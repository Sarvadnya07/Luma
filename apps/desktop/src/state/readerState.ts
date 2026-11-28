import { create } from "zustand";
import {
  Book,
  Annotation,
  ReadingProgress,
  OpenDocumentResult,
  ChapterContent,
  Bookmark,
  DocumentSearchMatch,
  ReaderSettings,
  PdfPageData,
  SyncMetadata,
  DocumentRange,
} from "@luma/shared-types";
import { DEFAULT_READER_SETTINGS } from "@luma/reader-ui";
import { LumaApi, type LumaApiClient } from "../lib/tauri";
import { perfTelemetry } from "../lib/perfTelemetry";
import { generateUuid } from "../lib/uuid";


// ----------------------------------------------------------------------------
// 1. Types
// ----------------------------------------------------------------------------

export type ReaderSidebarTab = "toc" | "annotations" | "bookmarks" | "search" | null;

export interface ReaderStoreState {
  currentBook: Book | null;
  documentData: OpenDocumentResult | null;
  currentChapter: ChapterContent | null;
  currentSpineIndex: number;
  currentPdfPage: number;
  leftPdfPageData: PdfPageData | null;
  rightPdfPageData: PdfPageData | null;
  readingProgress: ReadingProgress | null;
  annotations: Annotation[];
  bookmarks: Bookmark[];
  settings: ReaderSettings;
  sidebarTab: ReaderSidebarTab;
  isTypographyOpen: boolean;
  searchQuery: string;
  searchResults: DocumentSearchMatch[];
  activeTab: "library" | "reader";
  loading: boolean;
  statusMessage: string | null;
  activeSessionId: string | null;
  sessionStartTime: number | null;
  pendingScrollLocator: string | null;

  // Actions (same as before, but now use injected dependencies)
  setCurrentBook: (book: Book | null) => void;
  openBook: (book: Book, fileId?: string) => Promise<void>;
  closeReader: () => void;
  loadChapter: (spineIndex: number) => Promise<void>;
  loadPdfPage: (pageNumber: number) => Promise<void>;
  jumpToLocator: (locator: string) => Promise<void>;
  clearPendingScrollLocator: () => void;
  loadSettings: () => Promise<void>;
  updateSettings: (settings: Partial<ReaderSettings>) => void;
  setSidebarTab: (tab: ReaderSidebarTab) => void;
  createHighlight: (
    colorHex: string,
    quote: string,
    prefix?: string,
    suffix?: string,
    note?: string,
    pageNumber?: number,
    documentRange?: DocumentRange
  ) => Promise<void>;
  deleteAnnotation: (id: string) => Promise<void>;
  updateAnnotationNote: (id: string, note: string) => Promise<void>;
  toggleBookmark: () => Promise<void>;
  deleteBookmark: (id: string) => Promise<void>;
  searchInDoc: (query: string) => Promise<void>;
  setSearchResults: (results: DocumentSearchMatch[]) => void;
  clearSearch: () => void;
  setStatusMessage: (msg: string | null) => void;
  toggleTypography: () => void;
}

// ----------------------------------------------------------------------------
// 2. Configuration & Labels
// ----------------------------------------------------------------------------

export interface ReaderStoreLabels {
  deviceId?: string;
  defaultChapterTitle?: string;
  highlightCreated?: string;
  bookmarkAdded?: string;
  bookmarkRemoved?: string;
  annotationDeleted?: string;
  statusClearedAfterMs?: number;
  pagePrefix?: string;
  openFailedMessage?: string;
}

export interface ReaderStoreConfig {
  /** API client (defaults to global LumaApi) */
  api?: LumaApiClient;
  /** Logger instance (defaults to console) */
  logger?: Pick<Console, "debug" | "info" | "warn" | "error">;
  /** Debounce delay for saving progress (ms) */
  debounceDelay?: number;
  /** Labels for UI messages and defaults */
  labels?: ReaderStoreLabels;
  /** Default sync metadata for new entities */
  syncDefaults?: Partial<SyncMetadata>;
  /** Performance telemetry instance (defaults to perfTelemetry) */
  perfTelemetry?: typeof perfTelemetry;
}

// ----------------------------------------------------------------------------
// 3. Defaults
// ----------------------------------------------------------------------------

const DEFAULT_LABELS: Required<ReaderStoreLabels> = {
  deviceId: "00000000-0000-0000-0000-000000000001",
  defaultChapterTitle: "Untitled Chapter",
  highlightCreated: "Highlight created & anchored.",
  bookmarkAdded: "Bookmark added.",
  bookmarkRemoved: "Bookmark removed.",
  annotationDeleted: "Annotation deleted.",
  statusClearedAfterMs: 3000,
  pagePrefix: "Page ",
  openFailedMessage: "Failed to open document: ",
};

const DEFAULT_SYNC_DEFAULTS: Partial<SyncMetadata> = {
  version: 1,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  device_id: DEFAULT_LABELS.deviceId,
  is_deleted: false,
};


// ----------------------------------------------------------------------------
// 4. Factory Function
// ----------------------------------------------------------------------------

export function createReaderStore(config: ReaderStoreConfig = {}) {
  const {
    api = LumaApi,
    logger = console,
    debounceDelay = 400,
    labels = {},
    syncDefaults = {},
    perfTelemetry: perf = perfTelemetry,
  } = config;

  const mergedLabels: Required<ReaderStoreLabels> = {
    ...DEFAULT_LABELS,
    ...labels,
  };

  const mergedSyncDefaults: SyncMetadata = {
    ...DEFAULT_SYNC_DEFAULTS,
    ...syncDefaults,
  } as SyncMetadata;

  // Helper to create sync metadata with current timestamps and valid UUID device_id
  function createSyncMeta(overrideDeviceId?: string): SyncMetadata {
    const now = new Date().toISOString();
    const fallbackId = "00000000-0000-0000-0000-000000000001";
    const rawDevId = overrideDeviceId || mergedSyncDefaults.device_id || mergedLabels.deviceId || fallbackId;
    const isValidUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawDevId);
    const deviceId = isValidUuid ? rawDevId : fallbackId;
    return {
      version: mergedSyncDefaults.version ?? 1,
      created_at: now,
      updated_at: now,
      device_id: deviceId,
      is_deleted: false,
    };
  }

  let progressDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  let openSessionSeq = 0;
  let chapterLoadSeq = 0;
  let pdfLoadSeq = 0;
  let settingsLoaded = false;

  const READER_SETTINGS_KEY = "reader_settings";
  const VALID_THEMES = new Set(["light", "sepia", "paper", "dark", "eink"]);
  const VALID_FONTS = new Set(["serif", "sans", "mono"]);

  function normalizeReaderSettings(raw: Partial<ReaderSettings> | null | undefined): ReaderSettings {
    const fontSize =
      typeof raw?.fontSize === "number" && Number.isFinite(raw.fontSize)
        ? Math.max(12, Math.min(32, Math.round(raw.fontSize)))
        : DEFAULT_READER_SETTINGS.fontSize;
    const lineHeight =
      typeof raw?.lineHeight === "number" && Number.isFinite(raw.lineHeight)
        ? Math.max(1.1, Math.min(2.5, raw.lineHeight))
        : DEFAULT_READER_SETTINGS.lineHeight;
    const fontFamily =
      raw?.fontFamily && VALID_FONTS.has(raw.fontFamily)
        ? raw.fontFamily
        : DEFAULT_READER_SETTINGS.fontFamily;
    const theme =
      raw?.theme && VALID_THEMES.has(raw.theme) ? raw.theme : DEFAULT_READER_SETTINGS.theme;
    const marginHorizontal =
      typeof raw?.marginHorizontal === "number" && Number.isFinite(raw.marginHorizontal)
        ? Math.max(8, Math.min(128, raw.marginHorizontal))
        : DEFAULT_READER_SETTINGS.marginHorizontal;
    return {
      ...DEFAULT_READER_SETTINGS,
      ...raw,
      fontSize,
      lineHeight,
      fontFamily,
      theme,
      marginHorizontal,
    };
  }

  function debouncedSaveProgress(progress: ReadingProgress) {
    if (progressDebounceTimer) {
      clearTimeout(progressDebounceTimer);
    }
    progressDebounceTimer = setTimeout(() => {
      api.saveReadingProgress(progress).catch((err) => {
        logger.warn("[readerStore] Failed to persist reading progress:", err);
      });
      progressDebounceTimer = null;
    }, debounceDelay);
  }

  return create<ReaderStoreState>((set, get) => ({
    currentBook: null,
    documentData: null,
    currentChapter: null,
    currentSpineIndex: 0,
    currentPdfPage: 1,
    leftPdfPageData: null,
    rightPdfPageData: null,
    readingProgress: null,
    annotations: [],
    bookmarks: [],
    settings: {
      ...DEFAULT_READER_SETTINGS,
      theme: typeof localStorage !== "undefined" && localStorage.getItem("luma_theme") === "dark" ? "dark" : "light",
    },
    sidebarTab: null,
    isTypographyOpen: false,
    searchQuery: "",
    searchResults: [],
    activeTab: "library",
    loading: false,
    statusMessage: null,
    activeSessionId: null,
    sessionStartTime: null,
    pendingScrollLocator: null,

    // ------------------------------------------------------------------------
    // Actions
    // ------------------------------------------------------------------------
    setCurrentBook: (book) => {
      if (book) {
        get().openBook(book);
      } else {
        get().closeReader();
      }
    },

    openBook: async (book: Book, fileId?: string) => {
      const openSeq = ++openSessionSeq;
      ++chapterLoadSeq;
      ++pdfLoadSeq;
      set({
        loading: true,
        currentBook: book,
        activeTab: "reader",
        documentData: null,
        currentChapter: null,
        currentSpineIndex: 0,
        currentPdfPage: 1,
        leftPdfPageData: null,
        rightPdfPageData: null,
        readingProgress: null,
        annotations: [],
        bookmarks: [],
        searchQuery: "",
        searchResults: [],
        pendingScrollLocator: null,
        statusMessage: null,
      });
      perf.mark("LUMA_PERF_READER_OPEN", { bookId: book.id, title: book.title });
      try {
        if (!settingsLoaded) {
          await get().loadSettings();
        }
        const docData = await api.openReaderDocument(book.id, fileId);
        if (openSeq !== openSessionSeq) return;

        const annotations = docData.annotations || [];
        const bookmarks = docData.bookmarks || [];
        const startProgress = docData.initial_progress?.progress_percentage || 0;

        let session = null;
        try {
          session = await api.startReadingSession(book.id, startProgress);
        } catch (e) {
          logger.warn("[readerStore] Failed to start reading session:", e);
        }
        if (openSeq !== openSessionSeq) return;

        set({
          documentData: docData,
          annotations,
          bookmarks,
          readingProgress: docData.initial_progress || null,
          activeSessionId: session?.id || null,
          sessionStartTime: Date.now(),
        });

        // Restore initial position
        const fmt = docData.file.format;
        if (fmt === "epub" || fmt === "txt" || fmt === "md" || fmt === "html") {
          let initialIndex = 0;
          if (docData.initial_progress?.current_locator) {
            const match = docData.initial_progress.current_locator.match(/epubcfi\(\/6\/(\d+)/);
            if (match && match[1]) {
              const parsedSpine = Math.floor(parseInt(match[1], 10) / 2) - 1;
              if (parsedSpine >= 0 && parsedSpine < (docData.total_pages_or_spines || 1)) {
                initialIndex = parsedSpine;
              }
            } else if (docData.initial_progress.current_page_number) {
              const p = docData.initial_progress.current_page_number - 1;
              if (p >= 0 && p < (docData.total_pages_or_spines || 1)) {
                initialIndex = p;
              }
            }
          }
          await get().loadChapter(initialIndex);
        } else if (fmt === "pdf") {
          let initialPage = 1;
          if (docData.initial_progress?.current_page_number) {
            initialPage = docData.initial_progress.current_page_number;
          }
          await get().loadPdfPage(initialPage);
        } else if (fmt === "cbz" || fmt === "cbr") {
          let initialPage = 1;
          if (docData.initial_progress?.current_page_number) {
            initialPage = docData.initial_progress.current_page_number;
          } else if (docData.initial_progress?.current_locator) {
            const match = docData.initial_progress.current_locator.match(/(?:page=)?(\d+)/);
            if (match && match[1]) {
              initialPage = parseInt(match[1], 10);
            }
          }
          const total = docData.total_pages_or_spines || 1;
          const validPage = Math.max(1, Math.min(total, initialPage));
          const progress: ReadingProgress = {
            book_id: book.id,
            progress_percentage: validPage / total,
            current_locator: `page=${validPage}`,
            current_chapter_title: `Page ${validPage}`,
            current_page_number: validPage,
            total_pages: total,
            last_read_at: new Date().toISOString(),
            sync: createSyncMeta(book.sync?.device_id),
          };
          set({ readingProgress: progress });
        }
      } catch (err) {
        if (openSeq !== openSessionSeq) return;
        logger.error("Failed to open book:", err);
        const msg = `${mergedLabels.openFailedMessage}${err}`;
        set({ statusMessage: msg });
      } finally {
        if (openSeq === openSessionSeq) {
          set({ loading: false });
        }
      }
    },

    closeReader: () => {
      ++openSessionSeq;
      ++chapterLoadSeq;
      ++pdfLoadSeq;
      const { activeSessionId, sessionStartTime, readingProgress } = get();
      if (progressDebounceTimer) {
        clearTimeout(progressDebounceTimer);
        progressDebounceTimer = null;
        if (readingProgress) {
          api.saveReadingProgress(readingProgress).catch((err) => {
            logger.warn("[readerStore] Failed to flush reading progress:", err);
          });
        }
      }

      if (activeSessionId && sessionStartTime) {
        const durationSeconds = Math.max(1, Math.round((Date.now() - sessionStartTime) / 1000));
        const endProgress = readingProgress?.progress_percentage || 0;
        api.completeReadingSession(activeSessionId, endProgress, durationSeconds).catch((err) => {
          logger.warn("[readerStore] Failed to complete reading session:", err);
        });
      }

      set({
        currentBook: null,
        documentData: null,
        currentChapter: null,
        currentSpineIndex: 0,
        currentPdfPage: 1,
        leftPdfPageData: null,
        rightPdfPageData: null,
        readingProgress: null,
        annotations: [],
        bookmarks: [],
        searchQuery: "",
        searchResults: [],
        pendingScrollLocator: null,
        activeTab: "library",
        sidebarTab: null,
        isTypographyOpen: false,
        activeSessionId: null,
        sessionStartTime: null,
        loading: false,
      });
    },

    loadChapter: async (spineIndex: number) => {
      const { currentBook, documentData } = get();
      if (!currentBook) return;
      const targetBookId = currentBook.id;
      const seq = ++chapterLoadSeq;
      try {
        const chapter = await api.getReaderChapter(targetBookId, spineIndex);
        if (seq !== chapterLoadSeq || get().currentBook?.id !== targetBookId) return;

        const total = documentData?.total_pages_or_spines || 1;
        const pct = (spineIndex + 1) / total;
        const locator = `epubcfi(/6/${(spineIndex + 1) * 2}!/4/1:0)`;

        const progress: ReadingProgress = {
          book_id: targetBookId,
          progress_percentage: pct,
          current_locator: locator,
          current_chapter_title: chapter.title || mergedLabels.defaultChapterTitle,
          current_page_number: spineIndex + 1,
          total_pages: total,
          last_read_at: new Date().toISOString(),
          sync: createSyncMeta(currentBook.sync?.device_id),
        };

        set({
          currentChapter: chapter,
          currentSpineIndex: spineIndex,
          readingProgress: progress,
        });

        perf.mark("LUMA_PERF_EPUB_CONTENT_READY", { spineIndex, title: chapter.title });
        debouncedSaveProgress(progress);
      } catch (err) {
        if (seq !== chapterLoadSeq || get().currentBook?.id !== targetBookId) return;
        logger.error("Failed to load chapter:", err);
      }
    },

    loadPdfPage: async (pageNumber: number) => {
      const { currentBook, documentData } = get();
      if (!currentBook) return;
      const targetBookId = currentBook.id;
      const seq = ++pdfLoadSeq;
      try {
        const total = documentData?.total_pages_or_spines || 1;
        const validPage = Math.max(1, Math.min(total, pageNumber));
        const leftPage = validPage % 2 === 0 ? validPage : Math.max(1, validPage - 1);
        const rightPage = leftPage + 1;

        const [leftData, rightData] = await Promise.all([
          api.getReaderPdfPage(targetBookId, leftPage).catch(() => null),
          rightPage <= total ? api.getReaderPdfPage(targetBookId, rightPage).catch(() => null) : Promise.resolve(null),
        ]);
        if (seq !== pdfLoadSeq || get().currentBook?.id !== targetBookId) return;

        const pct = validPage / total;
        const locator = `page=${validPage}`;

        const progress: ReadingProgress = {
          book_id: targetBookId,
          progress_percentage: pct,
          current_locator: locator,
          current_chapter_title: `${mergedLabels.pagePrefix}${validPage}`,
          current_page_number: validPage,
          total_pages: total,
          last_read_at: new Date().toISOString(),
          sync: createSyncMeta(currentBook.sync?.device_id),
        };

        set({
          currentPdfPage: validPage,
          leftPdfPageData: leftData,
          rightPdfPageData: rightData,
          readingProgress: progress,
        });

        debouncedSaveProgress(progress);
      } catch (err) {
        if (seq !== pdfLoadSeq || get().currentBook?.id !== targetBookId) return;
        logger.error("Failed to load PDF page:", err);
      }
    },

    clearPendingScrollLocator: () => {
      set({ pendingScrollLocator: null });
    },

    jumpToLocator: async (locator: string) => {
      const { documentData, currentBook } = get();
      if (!locator || !documentData) return;

      const fmt = documentData.file.format;
      if (fmt === "epub" || fmt === "txt" || fmt === "md" || fmt === "html") {
        set({ pendingScrollLocator: locator });

        // 1. CFI match: epubcfi(/6/(\d+)...)
        const cfiMatch = locator.match(/epubcfi\(\/6\/(\d+)/);
        if (cfiMatch && cfiMatch[1]) {
          const spine = Math.floor(parseInt(cfiMatch[1], 10) / 2) - 1;
          if (spine >= 0 && spine < (documentData.total_pages_or_spines || 1)) {
            if (get().currentSpineIndex !== spine || !get().currentChapter) {
              await get().loadChapter(spine);
            }
            window.dispatchEvent(new CustomEvent("luma-reader-scroll-to", { detail: { locator } }));
            return;
          }
        }
        // 2. TOC item match
        const found = documentData.toc?.findIndex((t) => t.locator === locator || t.locator.includes(locator));
        if (found !== undefined && found !== -1) {
          if (get().currentSpineIndex !== found || !get().currentChapter) {
            await get().loadChapter(found);
          }
          window.dispatchEvent(new CustomEvent("luma-reader-scroll-to", { detail: { locator } }));
          return;
        }
        // 3. Offset match (txt/md/html): e.g. "offset:120", "md:offset=120", "html:offset=120"
        const offsetMatch = locator.match(/(?:(?:md:|html:)?offset[=:])(\d+)/);
        if (offsetMatch && offsetMatch[1]) {
          if (get().currentSpineIndex !== 0 || !get().currentChapter) {
            await get().loadChapter(0);
          }
          window.dispatchEvent(new CustomEvent("luma-reader-scroll-to", { detail: { locator } }));
          return;
        }
        // 4. Raw spine number
        const num = parseInt(locator, 10);
        if (!isNaN(num) && num >= 0 && num < (documentData.total_pages_or_spines || 1)) {
          if (get().currentSpineIndex !== num || !get().currentChapter) {
            await get().loadChapter(num);
          }
          window.dispatchEvent(new CustomEvent("luma-reader-scroll-to", { detail: { locator } }));
          return;
        }
        // 5. Default/Fallback
        if (!get().currentChapter) {
          await get().loadChapter(0);
        }
        window.dispatchEvent(new CustomEvent("luma-reader-scroll-to", { detail: { locator } }));
      } else if (fmt === "pdf") {
        const match = locator.match(/(?:page=)?(\d+)/);
        if (match && match[1]) {
          const page = parseInt(match[1], 10);
          await get().loadPdfPage(page);
        }
      } else if (fmt === "cbz" || fmt === "cbr") {
        const match = locator.match(/(?:page=)?(\d+)/);
        if (match && match[1] && currentBook && documentData) {
          const page = parseInt(match[1], 10);
          const total = documentData.total_pages_or_spines || 1;
          const validPage = Math.max(1, Math.min(total, page));
          const progress: ReadingProgress = {
            book_id: currentBook.id,
            progress_percentage: validPage / total,
            current_locator: `page=${validPage}`,
            current_chapter_title: `Page ${validPage}`,
            current_page_number: validPage,
            total_pages: total,
            last_read_at: new Date().toISOString(),
            sync: createSyncMeta(currentBook.sync?.device_id),
          };
          set({ readingProgress: progress });
          debouncedSaveProgress(progress);
        }
      }
    },

    loadSettings: async () => {
      try {
        const saved = await api.getSetting<Partial<ReaderSettings>>(READER_SETTINGS_KEY);
        settingsLoaded = true;
        if (saved && typeof saved === "object") {
          const normalized = normalizeReaderSettings(saved);
          const isDark = normalized.theme === "dark";
          if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", isDark);
            document.documentElement.style.colorScheme = isDark ? "dark" : "light";
          }
          set({ settings: normalized });
        }
      } catch (err) {
        logger.warn("[readerStore] Failed to load persisted reader settings:", err);
      }
    },

    updateSettings: (newSettings) => {
      let persistedSettings: ReaderSettings | null = null;
      set((state) => {
        const nextSettings = normalizeReaderSettings({ ...state.settings, ...newSettings });
        persistedSettings = nextSettings;
        if (newSettings.theme) {
          const isDark = nextSettings.theme === "dark";
          if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", isDark);
            document.documentElement.style.colorScheme = isDark ? "dark" : "light";
          }
          if (typeof localStorage !== "undefined") {
            localStorage.setItem("luma_theme", isDark ? "dark" : "light");
          }
        }
        return { settings: nextSettings };
      });
      if (persistedSettings) {
        api.setSetting(READER_SETTINGS_KEY, persistedSettings).catch((err) => {
          logger.warn("[readerStore] Failed to persist reader settings:", err);
          set({ statusMessage: "Failed to save reader settings." });
        });
      }
    },

    setSidebarTab: (tab) => {
      set({ sidebarTab: tab });
    },

    toggleTypography: () => {
      set((state) => ({ isTypographyOpen: !state.isTypographyOpen }));
    },

    createHighlight: async (colorHex, quote, prefix, suffix, note, pageNumber, documentRange) => {
      const { currentBook, currentSpineIndex, currentPdfPage, documentData } = get();
      if (!currentBook) return;

      const isPdf = documentData?.file.format === "pdf";
      const targetPage = pageNumber !== undefined ? pageNumber : currentPdfPage;
      const payload = JSON.stringify({
        exact: quote,
        prefix: prefix || null,
        suffix: suffix || null,
        normalized_exact: quote.toLowerCase().replace(/\s+/g, " "),
        spine_index: isPdf ? undefined : currentSpineIndex,
        page_number: isPdf ? targetPage : undefined,
        range: documentRange || undefined,
      });

      const newAnn: Annotation = {
        id: generateUuid(),
        book_id: currentBook.id,
        annotation_type: note ? "note" : "highlight",
        color_hex: colorHex,
        quote,
        note: note || null,
        anchor_payload_json: payload,
        sync: createSyncMeta(currentBook?.sync?.device_id),
      };

      await api.saveAnnotation(newAnn);
      const updated = await api.listAnnotations(currentBook.id);
      perf.mark("LUMA_PERF_ANNOTATION_SAVED", { bookId: currentBook.id });
      set({ annotations: updated, statusMessage: mergedLabels.highlightCreated });

      setTimeout(() => set({ statusMessage: null }), mergedLabels.statusClearedAfterMs);
    },

    deleteAnnotation: async (id: string) => {
      const { currentBook } = get();
      if (!currentBook) return;
      await api.deleteAnnotation(id);
      const updated = await api.listAnnotations(currentBook.id);
      set({ annotations: updated, statusMessage: mergedLabels.annotationDeleted });
      setTimeout(() => set({ statusMessage: null }), mergedLabels.statusClearedAfterMs);
    },

    updateAnnotationNote: async (id: string, note: string) => {
      const { currentBook } = get();
      if (!currentBook) return;
      await api.updateAnnotationNote(id, note || null);
      const updated = await api.listAnnotations(currentBook.id);
      set({ annotations: updated });
    },

    toggleBookmark: async () => {
      const { currentBook, readingProgress, bookmarks } = get();
      if (!currentBook || !readingProgress) return;

      const existing = bookmarks.find((b) => b.locator === readingProgress.current_locator);
      if (existing) {
        await api.deleteBookmark(existing.id);
        const updated = await api.listBookmarks(currentBook.id);
        set({ bookmarks: updated, statusMessage: mergedLabels.bookmarkRemoved });
      } else {
        const bmk = await api.createBookmark(
          currentBook.id,
          readingProgress.current_locator,
          readingProgress.current_chapter_title || `${mergedLabels.pagePrefix}${readingProgress.current_page_number || 1}`,
          readingProgress.current_chapter_title,
          readingProgress.current_page_number
        );
        set({ bookmarks: [bmk, ...bookmarks], statusMessage: mergedLabels.bookmarkAdded });
      }
      setTimeout(() => set({ statusMessage: null }), mergedLabels.statusClearedAfterMs);
    },

    deleteBookmark: async (id: string) => {
      const { currentBook } = get();
      if (!currentBook) return;
      await api.deleteBookmark(id);
      const updated = await api.listBookmarks(currentBook.id);
      set({ bookmarks: updated });
    },

    searchInDoc: async (query: string) => {
      const { currentBook } = get();
      if (!currentBook || !query.trim()) {
        set({ searchQuery: "", searchResults: [] });
        return;
      }
      set({ searchQuery: query });
      try {
        const results = await api.searchDocument(currentBook.id, query);
        set({ searchResults: results });
      } catch (err) {
        logger.error("In-doc search failed:", err);
      }
    },

    clearSearch: () => {
      set({ searchQuery: "", searchResults: [] });
    },

    setSearchResults: (results) => {
      set({ searchResults: results });
    },

    setStatusMessage: (msg) => {
      set({ statusMessage: msg });
    },
  }));
}

// ----------------------------------------------------------------------------
// 5. Default Export (Singleton)
// ----------------------------------------------------------------------------

export const useReaderStore = createReaderStore();

export function createReaderStoreForApi(api: LumaApiClient) {
  return createReaderStore({ api });
}