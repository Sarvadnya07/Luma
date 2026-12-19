import {
  Book,
  BookDetailViewData,
  Collection,
  Author,
  Series,
  Tag,
  ImportJob,
  LibraryFilterOptions,
  LibrarySortOptions,
  ReadingProgress,
  Annotation,
  ResolutionResult,
  OpenDocumentResult,
  ChapterContent,
  PdfPageData,
  DocumentSearchMatch,
  Bookmark,
  TocItem,
  ReadingStatus,
  LibraryState,
  BackupManifest,
  BackupPreview,
  BackupRecord,
  BulkOperationResult,
  DiagnosticsReport,
  JobProgress,
  MaintenanceResult,
  Note,
  Flashcard,
  StudyReview,
  ResearchProject,
  ResearchQuestion,
  ResearchEvidence,
  ResearchDraft,
  ReadingSession,
  ReadingAnalytics,
  DocumentStructure,
  StructureNode,
  DocumentRange,
  ResourceDescriptor,
  CitationContext,
  CanonicalSearchMatch,
} from "@luma/shared-types";

import {
  mockBooks,
  mockAnnotations,
  buildMockPdfBytes,
  buildMockChapterHtml,
  mockBookmarks,
  mockCollections,
  mockTags,
  mockBookTagIds,
  mockSettings,
  BOOK_AUTHORS_MAP,
  GATSBY_CHAPTER_3_HTML,
  MEDITATIONS_BOOK_2_HTML,
} from "./mockData";

// ============================================================================
// Mock CBZ fixture
// ============================================================================

/** Mock books whose primary file is not reflowable EPUB. */
const MOCK_BOOK_FORMATS: Record<string, "epub" | "pdf" | "cbz"> = {
  book_design_everyday: "pdf",
  book_clockwork_garden: "cbz",
  book_clockwork_garden_deflated: "cbz",
};

export function mockBookFormat(bookId: string): "epub" | "pdf" | "cbz" {
  return MOCK_BOOK_FORMATS[bookId] ?? "epub";
}

const CBZ_FIXTURES: Record<string, string> = {
  book_clockwork_garden: "fixtures/mini-comic.cbz",
  book_clockwork_garden_deflated: "fixtures/mini-comic-deflate.cbz",
};
const DEFAULT_CBZ_FIXTURE = "fixtures/mini-comic.cbz";
const cbzPagesCache = new Map<string, Promise<Uint8Array[]>>();

export interface ZipEntry {
  name: string;
  method: number;
  data: Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function zipCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** A ZIP method-8 payload is normally raw deflate, but some writers wrap it in zlib. */
function looksLikeZlibStream(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 2 &&
    (bytes[0]! & 0x0f) === 8 &&
    ((((bytes[0]! << 8) | bytes[1]!) % 31) === 0)
  );
}

async function inflateEntry(bytes: Uint8Array, format: "deflate-raw" | "deflate"): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This environment has no DecompressionStream, so deflated ZIP entries cannot be read.");
  }
  const payload = bytes.slice();
  const stream = new Blob([payload.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflateDeflateEntry(bytes: Uint8Array, name: string): Promise<Uint8Array> {
  const first = looksLikeZlibStream(bytes) ? "deflate" : "deflate-raw";
  try {
    return await inflateEntry(bytes, first);
  } catch {
    try {
      return await inflateEntry(bytes, first === "deflate" ? "deflate-raw" : "deflate");
    } catch (error) {
      throw new Error(`Unable to inflate ZIP entry "${name}": ${(error as Error).message}`, {
        cause: error,
      });
    }
  }
}

/**
 * Reads every entry of a ZIP archive (stored and deflate), verifying the sizes
 * and CRC recorded in the archive. Unsupported compression methods fail loudly
 * instead of returning bytes that are not the entry's payload.
 */
export async function readZipEntries(bytes: Uint8Array): Promise<ZipEntry[]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const scanLimit = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= scanLimit; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error("Not a ZIP archive: end-of-central-directory record not found.");
  }

  const count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (count === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) {
    throw new Error("Zip64 archives are not supported by the mock CBZ reader.");
  }

  let offset = centralOffset;
  const entries: ZipEntry[] = [];

  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error(`Corrupt ZIP archive: central directory entry ${i} is missing or truncated.`);
    }

    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const expectedCrc = view.getUint32(offset + 16, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));

    if (flags & 0x1) {
      throw new Error(`Encrypted ZIP entry "${name}" is not supported.`);
    }
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`Corrupt ZIP archive: local header for "${name}" is missing or truncated.`);
    }

    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) {
      throw new Error(`Corrupt ZIP archive: payload for "${name}" runs past the end of the file.`);
    }
    const raw = bytes.subarray(dataStart, dataEnd);

    let data: Uint8Array;
    if (method === 0) {
      data = raw.slice();
    } else if (method === 8) {
      data = await inflateDeflateEntry(raw, name);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for entry "${name}".`);
    }

    if (data.length !== uncompressedSize) {
      throw new Error(
        `ZIP size mismatch for "${name}": header says ${uncompressedSize} bytes, inflated ${data.length}.`
      );
    }
    const actualCrc = zipCrc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(
        `ZIP CRC mismatch for "${name}": header says ${expectedCrc.toString(16)}, computed ${actualCrc.toString(16)}.`
      );
    }

    entries.push({ name, method, data });
    offset += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

function loadCbzPages(bookId: string): Promise<Uint8Array[]> {
  const fixture = CBZ_FIXTURES[bookId] ?? DEFAULT_CBZ_FIXTURE;
  const cached = cbzPagesCache.get(fixture);
  if (cached) return cached;

  const base = typeof document !== "undefined" ? document.baseURI : "http://localhost/";
  const pagesPromise = fetch(new URL(fixture, base))
    .then((response) => {
      if (!response.ok) throw new Error(`CBZ fixture request failed: ${response.status}`);
      return response.arrayBuffer();
    })
    .then(async (buffer) => {
      const entries = await readZipEntries(new Uint8Array(buffer));
      return entries
        .filter((entry) => /\.(png|jpe?g|webp|gif)$/i.test(entry.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((entry) => entry.data);
    })
    .catch((error) => {
      cbzPagesCache.delete(fixture);
      console.error(`[LumaApi mock] Unable to read CBZ fixture ${fixture}:`, error);
      throw error;
    });

  cbzPagesCache.set(fixture, pagesPromise);
  return pagesPromise;
}

async function loadCbzPage(bookId: string, pageNumber: number): Promise<Uint8Array> {
  const pages = await loadCbzPages(bookId);
  const page = pages[pageNumber - 1];
  if (!page) {
    throw new Error(`CBZ page ${pageNumber} is outside the archive's ${pages.length} page(s).`);
  }
  return page;
}

// ============================================================================
// 1. Types & Configuration
// ============================================================================

export interface Logger {
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
}

export interface DefaultLabels {
  unknownAuthor?: string;
  readingStatusLabel?: string;
  inProgressLabel?: string;
  availableLabel?: string;
}

export interface MockDataProvider {
  books: Book[];
  collections: Collection[];
  tags: Tag[];
  annotations: Annotation[];
  bookmarks: Bookmark[];
  settings: Record<string, unknown>;
  authorMap: Record<string, string>;
  chapterHtml: Record<string, string>;
  bookOverrides?: Record<string, MockBookOverride>;
  bookTags?: Record<string, string[]>;
}

export interface LumaTransport {
  invoke<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T>;
}

export interface LumaApiConfig {
  /** If true, force mock implementation even when Tauri runtime is detected. */
  useMock?: boolean;
  /** Custom invoke function (defaults to dynamic `@tauri-apps/api/core` invoke). */
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
  /** Explicit transport; used by test-only browser integration. */
  transport?: LumaTransport;
  /** Custom mock data store. */
  mockData?: MockDataProvider;
  /** Custom logger instance. */
  logger?: Logger;
  /** Default fallback labels. */
  defaultLabels?: DefaultLabels;
}

// ============================================================================
// 2. Default Logger & Tauri Detection
// ============================================================================

class ConsoleLogger implements Logger {
  debug(...args: unknown[]) {
    console.debug(...args);
  }
  info(...args: unknown[]) {
    console.info(...args);
  }
  warn(...args: unknown[]) {
    console.warn(...args);
  }
  error(...args: unknown[]) {
    console.error(...args);
  }
}

export const isTauri = (): boolean =>
  typeof window !== "undefined" &&
  ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

// ============================================================================
// 3. Mock Data Store
// ============================================================================

/**
 * Browser-safe persistence for the mock path only. The Tauri path persists to
 * SQLite through IPC and never touches these keys.
 */
const MOCK_STORAGE_KEYS = {
  annotations: "luma_mock_annotations_v1",
  bookmarks: "luma_mock_bookmarks_v1",
  readingProgress: "luma_mock_reading_progress_v1",
  importedBooks: "luma_mock_imported_books_v1",
  libraryOverrides: "luma_mock_library_overrides_v1",
  collections: "luma_mock_collections_v1",
  tags: "luma_mock_tags_v1",
  bookTags: "luma_mock_book_tags_v1",
} as const;

/** Persisted per-book mutations (reading status, archive/trash state). */
interface MockBookOverride {
  reading_status?: ReadingStatus;
  library_state?: LibraryState;
  trashed_at?: string | null;
}

function readMockStorage<T>(key: string): T | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeMockStorage(key: string, value: unknown): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or privacy mode: in-memory mock state still works.
  }
}

/** Keeps the first occurrence of each id (persisted entries win over defaults). */
function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export class MockDataStore implements MockDataProvider {
  public books: Book[];
  public collections: Collection[];
  public tags: Tag[];
  public annotations: Annotation[];
  public bookmarks: Bookmark[];
  public settings: Record<string, unknown>;
  public authorMap: Record<string, string>;
  public chapterHtml: Record<string, string>;
  public readingProgress: Record<string, ReadingProgress>;
  public bookOverrides: Record<string, MockBookOverride>;
  public bookTags: Record<string, string[]>;

  constructor(initialData?: Partial<MockDataProvider>) {
    const persistedAnnotations =
      initialData?.annotations ?? readMockStorage<Annotation[]>(MOCK_STORAGE_KEYS.annotations) ?? [];
    const persistedBookmarks =
      initialData?.bookmarks ?? readMockStorage<Bookmark[]>(MOCK_STORAGE_KEYS.bookmarks) ?? [];
    const persistedBooks =
      initialData?.books ?? readMockStorage<Book[]>(MOCK_STORAGE_KEYS.importedBooks) ?? [];

    this.bookOverrides =
      initialData?.bookOverrides ??
      readMockStorage<Record<string, MockBookOverride>>(MOCK_STORAGE_KEYS.libraryOverrides) ??
      {};
    this.books = dedupeById([...persistedBooks, ...mockBooks]).map((book) =>
      this.bookOverrides[book.id] ? { ...book, ...this.bookOverrides[book.id] } : book
    );
    this.collections =
      initialData?.collections ??
      readMockStorage<Collection[]>(MOCK_STORAGE_KEYS.collections) ??
      [...mockCollections];
    this.tags =
      initialData?.tags ?? readMockStorage<Tag[]>(MOCK_STORAGE_KEYS.tags) ?? [...mockTags];
    this.bookTags =
      initialData?.bookTags ??
      readMockStorage<Record<string, string[]>>(MOCK_STORAGE_KEYS.bookTags) ??
      { ...mockBookTagIds };
    this.annotations = dedupeById([...persistedAnnotations, ...mockAnnotations]);
    this.bookmarks = dedupeById([...persistedBookmarks, ...mockBookmarks]);
    this.readingProgress =
      readMockStorage<Record<string, ReadingProgress>>(MOCK_STORAGE_KEYS.readingProgress) ?? {};
    this.settings = initialData?.settings ?? { ...mockSettings };
    this.authorMap = initialData?.authorMap ?? { ...BOOK_AUTHORS_MAP };
    this.chapterHtml = initialData?.chapterHtml ?? {
      gatsby: GATSBY_CHAPTER_3_HTML,
      meditations: MEDITATIONS_BOOK_2_HTML,
    };
  }
}

// ============================================================================
// 4. Main LumaApiClient
// ============================================================================

export class LumaApiClient {
  private config: {
    useMock: boolean;
    invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
    transport?: LumaTransport;
    logger: Logger;
    defaultLabels: Required<DefaultLabels>;
  };
  private logger: Logger;
  private mockStoreProvider: MockDataStore | null;

  /** Created on first use so the real Tauri path never touches mock localStorage. */
  private get mockStore(): MockDataStore {
    return (this.mockStoreProvider ??= new MockDataStore());
  }

  constructor(config: LumaApiConfig = {}) {
    const defaultLabels: DefaultLabels = {
      unknownAuthor: "Unknown Author",
      readingStatusLabel: "Reading",
      inProgressLabel: "In Progress",
      availableLabel: "Available",
    };

    this.mockStoreProvider = (config.mockData as MockDataStore) ?? null;
    const logger = config.logger ?? new ConsoleLogger();

    const defaultInvoke = async <T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> => {
      const { invoke } = await import("@tauri-apps/api/core");
      return invoke<T>(cmd, args);
    };

    this.config = {
      useMock: config.useMock ?? !isTauri(),
      invoke: config.invoke ?? defaultInvoke,
      transport: config.transport,
      logger,
      defaultLabels: {
          unknownAuthor: config.defaultLabels?.unknownAuthor ?? defaultLabels.unknownAuthor!,
          readingStatusLabel: config.defaultLabels?.readingStatusLabel ?? defaultLabels.readingStatusLabel!,
          inProgressLabel: config.defaultLabels?.inProgressLabel ?? defaultLabels.inProgressLabel!,
          availableLabel: config.defaultLabels?.availableLabel ?? defaultLabels.availableLabel!,
        },
    };

    this.logger = logger;
  }

  private isMock(): boolean {
    if (this.config.useMock) return true;
    return !isTauri();
  }

  private async _call<T>(cmd: string, args?: Record<string, unknown>, mockFn?: () => T | Promise<T>): Promise<T> {
    if (!this.config.transport && this.isMock() && mockFn) {
      return mockFn();
    }
    try {
      return await (this.config.transport
        ? this.config.transport.invoke<T>(cmd, args)
        : this.config.invoke<T>(cmd, args));
    } catch (err) {
      this.logger.error(`Tauri invoke failed for [${cmd}]:`, err);
      throw err;
    }
  }

  // --------------------------------------------------------------------------
  // Library API
  // --------------------------------------------------------------------------

  async listBooks(filter?: LibraryFilterOptions, sort?: LibrarySortOptions, page?: number, pageSize?: number): Promise<Book[]> {
    return this._call(
      "list_books",
      { filter, sort, page, pageSize },
      () => {
        let res = [...this.mockStore.books];
        if (filter?.library_state) {
          res = res.filter((b) => b.library_state === filter.library_state);
        } else {
          res = res.filter((b) => b.library_state === "active");
        }
        if (filter?.reading_status) {
          res = res.filter((b) => b.reading_status === filter.reading_status);
        }
        if (filter?.search_query) {
          const q = filter.search_query.toLowerCase();
          res = res.filter((b) => b.title.toLowerCase().includes(q) || (b.description && b.description.toLowerCase().includes(q)));
        }
        if (filter?.collection_id) {
          const collection = this.mockStore.collections.find((c) => c.id === filter.collection_id);
          res = collection ? res.filter((b) => collection.book_ids.includes(b.id)) : [];
        }
        if (filter?.tag_id) {
          const tagId = filter.tag_id;
          res = res.filter((b) => (this.mockStore.bookTags[b.id] ?? []).includes(tagId));
        }
        if (filter?.format) {
          const targetFormat = filter.format.toLowerCase();
          res = res.filter((b) => {
            const fmt =
              this.mockBookFormats.get(b.id) ??
              (b as { primary_format?: string }).primary_format ??
              "epub";
            return fmt.toLowerCase() === targetFormat;
          });
        }
        return res;
      }
    );
  }

  async getBookCoverDataUrl(bookId: string): Promise<string | null> {
    return this._call(
      "get_book_cover_data_url",
      { bookId },
      () => {
        const book = this.mockStore.books.find((b) => b.id === bookId);
        return book?.cover_image_path || null;
      }
    );
  }

  async getBookDetails(bookId: string): Promise<BookDetailViewData | null> {
    return this._call(
      "get_book_details",
      { bookId },
      () => {
        const book = this.mockStore.books.find((b) => b.id === bookId);
        if (!book) return null;

        const authorName = this.mockStore.authorMap[book.id] || this.config.defaultLabels.unknownAuthor || "Unknown Author";
        const fmt = this.mockBookFormats.get(book.id) ?? (book.id === "book_design_everyday" ? "pdf" : "epub");

        return {
          book,
          files: [
            {
              id: book.primary_file_id ?? "file_01",
              book_id: book.id,
              original_filename: `${book.title.replace(/\s+/g, "_")}.${fmt}`,
              relative_path: `library/${book.title.replace(/\s+/g, "_")}.${fmt}`,
              canonical_path: `/Users/luma/Documents/${book.title}.${fmt}`,
              format: fmt as BookDetailViewData["files"][number]["format"],
              mime_type: fmt === "pdf" ? "application/pdf" : "application/epub+zip",
              file_size_bytes: 4829104,
              sha256_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
              imported_at: book.sync.created_at,
              availability: "available",
            },
          ],
          authors: [
            {
              id: "auth_01",
              name: authorName,
              sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
            },
          ],
          series: book.series_id ? { id: book.series_id, title: "Foundation", sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false } } : null,
          tags: this.mockStore.tags.filter((t) => (this.mockStore.bookTags[book.id] ?? []).includes(t.id)),
          collections: this.mockStore.collections.filter((c) => c.book_ids.includes(bookId)),
          reading_progress: this.mockStore.readingProgress[book.id] ?? null,
        };
      }
    );
  }

  async openReaderDocument(bookId: string, fileId?: string): Promise<OpenDocumentResult> {
    return this._call(
      "open_reader_document",
      { bookId, fileId },
      () => {
        const book = this.mockStore.books.find((b) => b.id === bookId) || {
          id: bookId,
          title: bookId.startsWith("book_01918") ? "The Rust Programming Language" : this.mockStore.books[0]?.title || "Book Title",
          subtitle: null,
          author_ids: [],
          series_id: null,
          series_index: null,
          description: "Document reader content",
          publisher: null,
          published_date: null,
          language: "en",
          isbn: null,
          cover_image_id: null,
          cover_image_path: null,
          primary_file_id: fileId ?? "file_01",
          reading_status: "reading" as const,
          library_state: "active" as const,
          trashed_at: null,
          sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
        };
        const authorName = this.mockStore.authorMap[book.id] || this.config.defaultLabels.unknownAuthor || "Unknown Author";

        let toc: TocItem[] = [
          { title: "Chapter 1: The Principle of Architecture", locator: "epubcfi(/6/2!/4/1:0)", play_order: 1, children: [] },
          { title: "Chapter 2: Data Autonomy & Sync", locator: "epubcfi(/6/4!/4/1:0)", play_order: 2, children: [] },
          { title: "Chapter 3: Resilient Annotation Anchoring", locator: "epubcfi(/6/6!/4/1:0)", play_order: 3, children: [] },
          { title: "Chapter 4: Conclusion & Knowledge Mesh", locator: "epubcfi(/6/8!/4/1:0)", play_order: 4, children: [] },
        ];

        if (book.id === "book_great_gatsby") {
          toc = [
            { title: "Chapter I", locator: "epubcfi(/6/2!/4/1:0)", play_order: 1, children: [] },
            { title: "Chapter II", locator: "epubcfi(/6/4!/4/1:0)", play_order: 2, children: [] },
            { title: "Chapter III", locator: "epubcfi(/6/6!/4/1:0)", play_order: 3, children: [] },
            { title: "Chapter IV", locator: "epubcfi(/6/8!/4/1:0)", play_order: 4, children: [] },
            { title: "Chapter V", locator: "epubcfi(/6/10!/4/1:0)", play_order: 5, children: [] },
          ];
        } else if (book.id === "book_meditations") {
          toc = [
            { title: "Book One", locator: "epubcfi(/6/2!/4/1:0)", play_order: 1, children: [] },
            {
              title: "Book Two",
              locator: "epubcfi(/6/4!/4/1:0)",
              play_order: 2,
              children: [
                { title: "Section 1", locator: "epubcfi(/6/4!/4/2:0)", play_order: 1, children: [] },
                { title: "Section 2", locator: "epubcfi(/6/4!/4/4:0)", play_order: 2, children: [] },
                { title: "Section 3", locator: "epubcfi(/6/4!/4/6:0)", play_order: 3, children: [] },
              ],
            },
            { title: "Book Three", locator: "epubcfi(/6/6!/4/1:0)", play_order: 42, children: [] },
            { title: "Book Four", locator: "epubcfi(/6/8!/4/1:0)", play_order: 58, children: [] },
            { title: "Book Five", locator: "epubcfi(/6/10!/4/1:0)", play_order: 74, children: [] },
          ];
        }

        const format = mockBookFormat(book.id);
        const isPdf = format === "pdf";
        const isCbz = format === "cbz";
        if (isCbz) {
          toc = [
            { title: "Page 1", locator: "page=1", play_order: 1, children: [] },
            { title: "Page 2", locator: "page=2", play_order: 2, children: [] },
          ];
        }

        return {
          book,
          file: {
            id: book.primary_file_id ?? "file_01",
            book_id: book.id,
            original_filename: `${book.title}.${format}`,
            relative_path: `library/${book.title}.${format}`,
            canonical_path: `/Users/luma/${book.title}.${format}`,
            format,
            mime_type: isPdf
              ? "application/pdf"
              : isCbz
              ? "application/vnd.comicbook+zip"
              : "application/epub+zip",
            file_size_bytes: 3429104,
            sha256_hash: "mocksha256",
            imported_at: new Date().toISOString(),
            availability: "available",
          },
          metadata: {
            title: book.title,
            authors: [authorName],
            language: "en",
            publisher: book.publisher || "Publisher",
            description: book.description,
            isbn: book.isbn,
            format,
            total_pages_or_spines: toc.length,
          },
          toc,
          total_pages_or_spines: toc.length,
          capabilities: {
            supports_reflow: !isPdf && !isCbz,
            supports_fixed_layout: isPdf || isCbz,
            supports_cfi: !isPdf && !isCbz,
            supports_page_coordinates: isPdf || isCbz,
            supports_embedded_fonts: !isCbz,
            supports_text_extraction: !isCbz,
          },
          initial_progress: this.mockStore.readingProgress[book.id] ?? {
            book_id: book.id,
            progress_percentage: book.id === "book_great_gatsby" ? 0.66 : book.id === "book_meditations" ? 0.15 : 0.75,
            current_locator: book.id === "book_meditations" ? "epubcfi(/6/4!/4/6:0)" : "epubcfi(/6/6!/4/1:0)",
            current_chapter_title: book.id === "book_meditations" ? "Book Two" : book.id === "book_great_gatsby" ? "Chapter III" : "Chapter 1",
            current_page_number: 1,
            total_pages: toc.length,
            last_read_at: new Date().toISOString(),
            sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
          },
          annotations: this.mockStore.annotations.filter((a) => a.book_id === bookId),
          bookmarks: this.mockStore.bookmarks.filter((b) => b.book_id === bookId),
        };
      }
    );
  }

  async getReaderChapter(bookId: string, spineIndex: number): Promise<ChapterContent> {
    return this._call(
      "get_reader_chapter",
      { bookId, spineIndex },
      () => {
        const roman = ["I", "II", "III", "IV", "V"][spineIndex] || String(spineIndex + 1);

        if (bookId === "book_great_gatsby") {
          const chapterTitle = `Chapter ${roman}`;
          return {
            spine_index: spineIndex,
            id: `gatsby_ch_${spineIndex + 1}`,
            title: chapterTitle,
            href: `text/ch${spineIndex + 1}.xhtml`,
            html_content:
              spineIndex === 2
                ? this.mockStore.chapterHtml.gatsby || GATSBY_CHAPTER_3_HTML
                : buildMockChapterHtml("The Great Gatsby", "F. Scott Fitzgerald", chapterTitle.toUpperCase()),
            text_content: "Chapter III. There was music from my neighbor's house through the summer nights. In his blue gardens men and girls came and went like moths among the whisperings and the champagne and the stars.",
          };
        }

        if (bookId === "book_meditations") {
          const bookTitle = `Book ${
            ["One", "Two", "Three", "Four", "Five"][spineIndex] || spineIndex + 1
          }`;
          return {
            spine_index: spineIndex,
            id: `meditations_book_${spineIndex + 1}`,
            title: bookTitle,
            href: `text/book${spineIndex + 1}.xhtml`,
            html_content:
              spineIndex === 1
                ? this.mockStore.chapterHtml.meditations || MEDITATIONS_BOOK_2_HTML
                : buildMockChapterHtml("Meditations", "Marcus Aurelius", bookTitle.toUpperCase()),
            text_content: "Book Two. Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. The third then is the ruling part: consider thus: Thou art an old man.",
          };
        }

        const book = this.mockStore.books.find((b) => b.id === bookId);
        const title = book?.title ?? "Untitled";
        const author =
          this.mockStore.authorMap[bookId] || this.config.defaultLabels.unknownAuthor || "Unknown Author";
        const chapterTitle = `Chapter ${spineIndex + 1}`;

        return {
          spine_index: spineIndex,
          id: `ch_${spineIndex + 1}`,
          title: chapterTitle,
          href: `text/ch${spineIndex + 1}.xhtml`,
          html_content: buildMockChapterHtml(title, author, chapterTitle.toUpperCase()),
          text_content: `Chapter ${spineIndex + 1} of ${title} by ${author}. This edition is presented for local reading and annotation; selections made here become anchored annotations that survive later layout shifts.`,
        };
      }
    );
  }

  async getReaderPdfPage(bookId: string, pageNumber: number): Promise<PdfPageData> {
    return this._call(
      "get_reader_pdf_page",
      { bookId, pageNumber },
      () => ({
        page_number: pageNumber,
        width_pt: 595.0,
        height_pt: 842.0,
        text_content: `PDF Page ${pageNumber} content for local reading. Annotation integrity remains preserved.`,
      })
    );
  }

  private mockFileBytes = new Map<string, Uint8Array>();
  private mockBookFormats = new Map<string, string>();

  async getBookFileBytes(bookId: string, fileId?: string): Promise<Uint8Array> {
    const res = await this._call<number[] | Uint8Array | ArrayBuffer>(
      "get_book_file_bytes",
      { bookId, fileId },
      () => this.mockFileBytes.get(bookId) ?? buildMockPdfBytes()
    );
    if (!res) return new Uint8Array();
    if (res instanceof Uint8Array) return res;
    if (res instanceof ArrayBuffer) return new Uint8Array(res);
    if (Array.isArray(res)) return new Uint8Array(res);
    return new Uint8Array();
  }

  async searchDocument(bookId: string, query: string): Promise<DocumentSearchMatch[]> {
    return this._call(
      "search_document",
      { bookId, query },
      () => {
        const q = query.toLowerCase();
        if ("annotation integrity".includes(q) || "architecture".includes(q) || "systems".includes(q)) {
          return [
            {
              spine_index: 0,
              chapter_title: "Chapter 1: The Principle of Architecture",
              locator: "epubcfi(/6/2!/4/100:0)",
              snippet: "...Annotation integrity is the cornerstone of any serious reading system...",
              match_char_offset: 120,
            },
          ];
        }
        return [];
      }
    );
  }

  // --------------------------------------------------------------------------
  // Canonical Document Access API (ARCH-01)
  // --------------------------------------------------------------------------

  async getDocumentStructure(bookId: string): Promise<DocumentStructure> {
    return this._call(
      "get_document_structure",
      { bookId },
      () => ({
        root: {
          id: "root",
          kind: { type: "document" },
          text: "Document Root",
          children: [
            {
              id: "p0",
              kind: { type: "paragraph", data: { index: 0 } },
              text: "Sample paragraph content for local reading and canonical access.",
              children: [],
              range: {
                start: { section_index: 0, char_offset: 0 },
                end: { section_index: 0, char_offset: 68 },
              },
            },
          ],
        },
        total_sections: 1,
        total_paragraphs: 1,
        total_words: 10,
      })
    );
  }

  async getDocumentNodeText(bookId: string, nodeId: string): Promise<string> {
    return this._call(
      "get_document_node_text",
      { bookId, nodeId },
      () => "Sample paragraph content for local reading and canonical access."
    );
  }

  async getDocumentRangeText(bookId: string, range: DocumentRange): Promise<string> {
    return this._call(
      "get_document_range_text",
      { bookId, range },
      () => "Sample paragraph content for local reading and canonical access."
    );
  }

  async getDocumentParagraph(bookId: string, sectionOrPage: number, paragraphIndex: number): Promise<string> {
    return this._call(
      "get_document_paragraph",
      { bookId, sectionOrPage, paragraphIndex },
      () => "Sample paragraph content for local reading and canonical access."
    );
  }

  async getDocumentHeadings(bookId: string): Promise<StructureNode[]> {
    return this._call(
      "get_document_headings",
      { bookId },
      () => []
    );
  }

  async getDocumentResources(bookId: string): Promise<ResourceDescriptor[]> {
    return this._call(
      "get_document_resources",
      { bookId },
      () => []
    );
  }

  async readDocumentResource(bookId: string, hrefOrId: string): Promise<Uint8Array> {
    const res = await this._call<number[] | Uint8Array | ArrayBuffer>(
      "read_document_resource",
      { bookId, hrefOrId },
      () => {
        const pageMatch = /^page=(\d+)$/.exec(hrefOrId);
        if (pageMatch && mockBookFormat(bookId) === "cbz") {
          return loadCbzPage(bookId, Number(pageMatch[1]));
        }
        return new Uint8Array();
      }
    );
    if (!res) return new Uint8Array();
    if (res instanceof Uint8Array) return res;
    if (res instanceof ArrayBuffer) return new Uint8Array(res);
    if (Array.isArray(res)) return new Uint8Array(res);
    return new Uint8Array();
  }

  async getDocumentCitation(bookId: string, range: DocumentRange): Promise<CitationContext> {
    return this._call(
      "get_document_citation",
      { bookId, range },
      () => ({
        document_title: "Document",
        authors: ["Unknown Author"],
        locator: "section:0,offset:0",
        quote: "Sample quotation from canonical model.",
        formatted_citation: 'Unknown Author (n.d.). Document, "section:0,offset:0". "Sample quotation from canonical model."',
      })
    );
  }

  async searchDocumentCanonical(bookId: string, query: string): Promise<CanonicalSearchMatch[]> {
    return this._call(
      "search_document_canonical",
      { bookId, query },
      () => []
    );
  }

  async listBookmarks(bookId: string): Promise<Bookmark[]> {
    return this._call(
      "list_bookmarks",
      { bookId },
      () => this.mockStore.bookmarks.filter((b) => b.book_id === bookId)
    );
  }

  async createBookmark(
    bookId: string,
    locator: string,
    title?: string | null,
    chapterTitle?: string | null,
    pageNumber?: number | null
  ): Promise<Bookmark> {
    return this._call(
      "create_bookmark",
      { bookId, locator, title, chapterTitle, pageNumber },
      () => {
        const newBmk: Bookmark = {
          id: `bmk_${Date.now()}`,
          book_id: bookId,
          locator,
          title: title || null,
          chapter_title: chapterTitle || null,
          page_number: pageNumber || null,
          sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
        };
        this.mockStore.bookmarks.push(newBmk);
        this.persistMockBookmarks();
        return newBmk;
      }
    );
  }

  async deleteBookmark(bookmarkId: string): Promise<void> {
    return this._call(
      "delete_bookmark",
      { bookmarkId },
      () => {
        this.mockStore.bookmarks = this.mockStore.bookmarks.filter((b) => b.id !== bookmarkId);
        this.persistMockBookmarks();
      }
    );
  }

  async listAnnotations(bookId: string): Promise<Annotation[]> {
    return this._call(
      "list_annotations",
      { bookId },
      () => this.mockStore.annotations.filter((a) => a.book_id === bookId)
    );
  }

  async listAllAnnotations(): Promise<Annotation[]> {
    return this._call(
      "list_all_annotations",
      undefined,
      () => [...this.mockStore.annotations]
    );
  }

  async saveAnnotation(annotation: Annotation): Promise<void> {
    return this._call(
      "save_annotation",
      { annotation },
      () => {
        const idx = this.mockStore.annotations.findIndex((a) => a.id === annotation.id);
        if (idx >= 0) {
          this.mockStore.annotations[idx] = annotation;
        } else {
          this.mockStore.annotations.push(annotation);
        }
        this.persistMockAnnotations();
      }
    );
  }

  async deleteAnnotation(annotationId: string): Promise<void> {
    return this._call(
      "delete_annotation",
      { annotationId },
      () => {
        this.mockStore.annotations = this.mockStore.annotations.filter((a) => a.id !== annotationId);
        this.persistMockAnnotations();
      }
    );
  }

  async updateAnnotationNote(annotationId: string, note: string | null): Promise<void> {
    return this._call(
      "update_annotation_note",
      { annotationId, note },
      () => {
        const target = this.mockStore.annotations.find((a) => a.id === annotationId);
        if (target) {
          target.note = note;
          target.sync.updated_at = new Date().toISOString();
          target.sync.version += 1;
          this.persistMockAnnotations();
        }
      }
    );
  }

  async updateBookMetadata(
    bookId: string,
    metadata: {
      title: string;
      subtitle?: string | null;
      description?: string | null;
      publisher?: string | null;
      published_date?: string | null;
      language?: string | null;
      isbn?: string | null;
    }
  ): Promise<void> {
    return this._call(
      "update_book_metadata",
      { bookId, metadata },
      () => {
        const idx = this.mockStore.books.findIndex((b) => b.id === bookId);
        if (idx !== -1 && this.mockStore.books[idx]) {
          const b = this.mockStore.books[idx]!;
          this.mockStore.books[idx] = {
            ...b,
            ...metadata,
            sync: { ...b.sync, updated_at: new Date().toISOString(), version: b.sync.version + 1 },
          };
        }
      }
    );
  }

  async setReadingStatus(bookId: string, status: ReadingStatus): Promise<void> {
    return this._call(
      "set_reading_status",
      { bookId, status },
      () => {
        const idx = this.mockStore.books.findIndex((b) => b.id === bookId);
        if (idx !== -1 && this.mockStore.books[idx]) {
          this.mockStore.books[idx]!.reading_status = status;
        }
        this.mockStore.bookOverrides[bookId] = {
          ...this.mockStore.bookOverrides[bookId],
          reading_status: status,
        };
        this.persistMockLibraryOverrides();
      }
    );
  }

  async trashBook(bookId: string): Promise<void> {
    return this._call(
      "trash_book",
      { bookId },
      () => {
        const idx = this.mockStore.books.findIndex((b) => b.id === bookId);
        if (idx !== -1 && this.mockStore.books[idx]) {
          this.mockStore.books[idx]!.library_state = "trashed";
          this.mockStore.books[idx]!.trashed_at = new Date().toISOString();
        }
        this.mockStore.bookOverrides[bookId] = {
          ...this.mockStore.bookOverrides[bookId],
          library_state: "trashed",
          trashed_at: new Date().toISOString(),
        };
        this.persistMockLibraryOverrides();
      }
    );
  }

  async restoreBook(bookId: string): Promise<void> {
    return this._call(
      "restore_book",
      { bookId },
      () => {
        const idx = this.mockStore.books.findIndex((b) => b.id === bookId);
        if (idx !== -1 && this.mockStore.books[idx]) {
          this.mockStore.books[idx]!.library_state = "active";
          this.mockStore.books[idx]!.trashed_at = null;
        }
        this.mockStore.bookOverrides[bookId] = {
          ...this.mockStore.bookOverrides[bookId],
          library_state: "active",
          trashed_at: null,
        };
        this.persistMockLibraryOverrides();
      }
    );
  }

  async deleteBookPermanently(bookId: string, deleteFiles: boolean): Promise<void> {
    return this._call(
      "delete_book_permanently",
      { bookId, deleteFiles },
      () => {
        const idx = this.mockStore.books.findIndex((b) => b.id === bookId);
        if (idx !== -1) {
          this.mockStore.books.splice(idx, 1);
          this.persistMockImportedBooks();
        }
      }
    );
  }

  async pickImportFiles(): Promise<string[]> {
    return this._call(
      "pick_import_files",
      undefined,
      () => []
    );
  }

  async pickImportDirectory(): Promise<string | null> {
    return this._call(
      "pick_import_directory",
      undefined,
      () => null
    );
  }

  async importFileBytes(filename: string, data: Uint8Array): Promise<ImportJob> {
    return this._call(
      "import_file_bytes",
      { filename, data: Array.from(data) },
      async () => {
        const job = await this.importFiles([filename]);
        for (const item of job.items) {
          if (item.book_id) {
            this.mockFileBytes.set(item.book_id, data);
          }
        }
        return job;
      }
    );
  }

  async importFiles(filePaths: string[]): Promise<ImportJob> {
    return this._call(
      "import_files",
      { filePaths },
      () => {
        const newItems = filePaths.map((fp, i) => {
          const name = fp.split(/[\\/]/).pop() || `Imported Book ${this.mockStore.books.length + 1}`;
          const ext = (name.split(".").pop() || "epub").toLowerCase();
          const bookId = `book_mock_${Date.now()}_${i}`;
          this.mockBookFormats.set(bookId, ext);
          if (ext === "pdf" || ext === "cbz" || ext === "epub") {
            MOCK_BOOK_FORMATS[bookId] = ext;
          }
          const newBook: Book = {
            id: bookId,
            title: name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " "),
            subtitle: null,
            author_ids: [],
            series_id: null,
            series_index: null,
            description: "Locally imported digital publication.",
            publisher: "Independent",
            published_date: "2024",
            language: "en",
            isbn: null,
            cover_image_id: null,
            cover_image_path: null,
            primary_file_id: `file_mock_${Date.now()}_${i}`,
            reading_status: "unread",
            library_state: "active",
            trashed_at: null,
            sync: {
              version: 1,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              device_id: "dev_01",
              is_deleted: false,
            },
          };
          this.mockStore.books.push(newBook);
          this.persistMockImportedBooks();
          return {
            source_path: fp,
            original_filename: name,
            status: "success" as const,
            book_id: newBook.id,
            file_id: newBook.primary_file_id,
            duplicate_level: "unrelated" as const,
            error_message: null,
          };
        });

        return {
          id: `job_${Date.now()}`,
          total_files: filePaths.length,
          completed_count: filePaths.length,
          failed_count: 0,
          skipped_count: 0,
          status: "completed" as const,
          items: newItems,
          started_at: new Date().toISOString(),
          ended_at: new Date().toISOString(),
        };
      }
    );
  }

  async importDirectory(dirPath: string, recursive: boolean): Promise<ImportJob> {
    return this._call(
      "import_directory",
      { dirPath, recursive },
      () => this.importFiles([`${dirPath}/sample_epub.epub`, `${dirPath}/sample_pdf.pdf`])
    );
  }

  async listCollections(): Promise<Collection[]> {
    return this._call(
      "list_collections",
      undefined,
      () => this.mockStore.collections
    );
  }

  async createCollection(name: string, description?: string): Promise<Collection> {
    return this._call(
      "create_collection",
      { name, description },
      () => {
        const newCol: Collection = {
          id: `col_${Date.now()}`,
          name,
          description: description || null,
          book_ids: [],
          sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
        };
        this.mockStore.collections.push(newCol);
        this.persistMockCollections();
        return newCol;
      }
    );
  }

  async addBooksToCollection(collectionId: string, bookIds: string[]): Promise<void> {
    return this._call(
      "add_books_to_collection",
      { collectionId, bookIds },
      () => {
        const col = this.mockStore.collections.find((c) => c.id === collectionId);
        if (col) {
          for (const bid of bookIds) {
            if (!col.book_ids.includes(bid)) col.book_ids.push(bid);
          }
          this.persistMockCollections();
        }
      }
    );
  }

  async removeBookFromCollection(collectionId: string, bookId: string): Promise<void> {
    return this._call(
      "remove_book_from_collection",
      { collectionId, bookId },
      () => {
        const col = this.mockStore.collections.find((c) => c.id === collectionId);
        if (col) {
          col.book_ids = col.book_ids.filter((id) => id !== bookId);
          this.persistMockCollections();
        }
      }
    );
  }

  async deleteCollection(collectionId: string): Promise<void> {
    return this._call(
      "delete_collection",
      { collectionId },
      () => {
        this.mockStore.collections = this.mockStore.collections.filter((c) => c.id !== collectionId);
        this.persistMockCollections();
      }
    );
  }

  async listTags(): Promise<Tag[]> {
    return this._call(
      "list_tags",
      undefined,
      () => this.mockStore.tags
    );
  }

  async addTagToBook(bookId: string, tagName: string): Promise<Tag> {
    return this._call(
      "add_tag_to_book",
      { bookId, tagName },
      () => {
        let tag = this.mockStore.tags.find((t) => t.name.toLowerCase() === tagName.toLowerCase());
        if (!tag) {
          tag = {
            id: `tag_${Date.now()}`,
            name: tagName,
            color_hex: "#38bdf8",
            sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
          };
          this.mockStore.tags.push(tag);
        }
        const tagId = tag.id;
        const current = this.mockStore.bookTags[bookId] ?? [];
        if (!current.includes(tagId)) {
          this.mockStore.bookTags[bookId] = [...current, tagId];
        }
        this.persistMockTags();
        return tag;
      }
    );
  }

  async removeTagFromBook(bookId: string, tagId: string): Promise<void> {
    return this._call(
      "remove_tag_from_book",
      { bookId, tagId },
      () => {
        const current = this.mockStore.bookTags[bookId] ?? [];
        this.mockStore.bookTags[bookId] = current.filter((id) => id !== tagId);
        this.persistMockTags();
      }
    );
  }

  async listAuthors(): Promise<Author[]> {
    return this._call(
      "list_authors",
      undefined,
      () => []
    );
  }

  async listSeries(): Promise<Series[]> {
    return this._call(
      "list_series",
      undefined,
      () => []
    );
  }

  async reconcileLibraryFiles(): Promise<number> {
    return this._call(
      "reconcile_library_files",
      undefined,
      () => 0
    );
  }

  async getReadingProgress(bookId: string): Promise<ReadingProgress | null> {
    return this._call(
      "get_reading_progress",
      { bookId },
      () => this.mockStore.readingProgress[bookId] ?? null
    );
  }

  async saveReadingProgress(progress: ReadingProgress): Promise<void> {
    return this._call(
      "save_reading_progress",
      { progress },
      () => {
        this.mockStore.readingProgress[progress.book_id] = progress;
        writeMockStorage(MOCK_STORAGE_KEYS.readingProgress, this.mockStore.readingProgress);
      }
    );
  }

  async resolveAnchor(
    exact: string,
    prefix: string | null,
    suffix: string | null,
    documentText: string
  ): Promise<ResolutionResult> {
    return this._call(
      "resolve_anchor",
      // Rust command parameter is `quote`; Tauri maps camelCase keys to snake_case
      // parameters, so the key must match it exactly.
      { quote: exact, prefix, suffix, documentText },
      () => {
        const idx = documentText.indexOf(exact);
        if (idx !== -1) {
          return {
            status: "highconfidence",
            data: {
              start_char: idx,
              end_char: idx + exact.length,
              matched_text: exact,
              confidence_score: 1.0,
              exact_text_matched: true,
              prefix_matched: true,
              suffix_matched: true,
              fuzzy_similarity: 1.0,
            },
          };
        }

        return {
          status: "failed",
          data: {
            reason: "Anchor text not found in document",
          },
        };
      }
    );
  }

  // Bulk Operations
  async bulkAddTags(bookIds: string[], tagNames: string[]): Promise<BulkOperationResult> {
    return this._call(
      "bulk_add_tags",
      { payload: { book_ids: bookIds, tag_names: tagNames } },
      () => {
        const count = bookIds.length * tagNames.length;
        let successful = 0;
        for (const bookId of bookIds) {
          for (const tagName of tagNames) {
            let tag = this.mockStore.tags.find(
              (t) => t.name.toLowerCase() === tagName.trim().toLowerCase()
            );
            if (!tag) {
              tag = {
                id: `tag_${Date.now()}_${this.mockStore.tags.length}`,
                name: tagName.trim(),
                color_hex: "#38bdf8",
                sync: { version: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), device_id: "dev_01", is_deleted: false },
              };
              this.mockStore.tags.push(tag);
            }
            const current = this.mockStore.bookTags[bookId] ?? [];
            if (!current.includes(tag.id)) {
              this.mockStore.bookTags[bookId] = [...current, tag.id];
              successful += 1;
            }
          }
        }
        this.persistMockTags();
        return { total: count, successful, failed: count - successful };
      }
    );
  }

  async bulkAddToCollection(collectionId: string, bookIds: string[]): Promise<BulkOperationResult> {
    return this._call(
      "bulk_add_to_collection",
      { payload: { collection_id: collectionId, book_ids: bookIds } },
      () => {
        const col = this.mockStore.collections.find((c) => c.id === collectionId);
        let successful = 0;
        if (col) {
          for (const bookId of bookIds) {
            if (!col.book_ids.includes(bookId)) {
              col.book_ids.push(bookId);
              successful += 1;
            }
          }
          this.persistMockCollections();
        }
        return { total: bookIds.length, successful, failed: bookIds.length - successful };
      }
    );
  }

  async bulkTrashBooks(bookIds: string[]): Promise<BulkOperationResult> {
    return this._call(
      "bulk_trash_books",
      { bookIds },
      () => {
        for (const bookId of bookIds) {
          const book = this.mockStore.books.find((b) => b.id === bookId);
          if (!book) continue;
          book.library_state = "trashed";
          book.trashed_at = new Date().toISOString();
          this.mockStore.bookOverrides[bookId] = {
            ...this.mockStore.bookOverrides[bookId],
            library_state: "trashed",
            trashed_at: book.trashed_at,
          };
        }
        this.persistMockLibraryOverrides();
        return { total: bookIds.length, successful: bookIds.length, failed: 0 };
      }
    );
  }

  async bulkSetReadingStatus(bookIds: string[], status: ReadingStatus): Promise<BulkOperationResult> {
    return this._call(
      "bulk_set_reading_status",
      { payload: { book_ids: bookIds, status } },
      () => {
        for (const bookId of bookIds) {
          const book = this.mockStore.books.find((b) => b.id === bookId);
          if (!book) continue;
          book.reading_status = status;
          this.mockStore.bookOverrides[bookId] = {
            ...this.mockStore.bookOverrides[bookId],
            reading_status: status,
          };
        }
        this.persistMockLibraryOverrides();
        return { total: bookIds.length, successful: bookIds.length, failed: 0 };
      }
    );
  }

  // Search
  async searchLibrary(query: string, bookIdFilter?: string | null, maxResults?: number): Promise<{ hits: DocumentSearchMatch[]; total_count: number; query_duration_ms: number }> {
    return this._call(
      "search_library",
      { query, bookIdFilter, maxResults },
      () => ({ hits: [], total_count: 0, query_duration_ms: 0 })
    );
  }

  // Settings
  async getSetting<T = unknown>(key: string): Promise<T | null> {
    return this._call(
      "get_setting",
      { key },
      () => {
        try {
          if (typeof localStorage !== "undefined") {
            const val = localStorage.getItem(`luma_setting_${key}`);
            if (val) return JSON.parse(val);
          }
        } catch (err) {
          this.logger.warn(`localStorage getSetting("${key}") failed, using in-memory mock store:`, err);
        }
        return (this.mockStore.settings[key] as T) ?? null;
      }
    );
  }

  async setSetting(key: string, value: unknown): Promise<void> {
    return this._call(
      "set_setting",
      { key, value },
      () => {
        try {
          if (typeof localStorage !== "undefined") {
            localStorage.setItem(`luma_setting_${key}`, JSON.stringify(value));
          }
        } catch (err) {
          this.logger.warn(`localStorage setSetting("${key}") failed, setting kept in memory only:`, err);
        }
        this.mockStore.settings[key] = value;
      }
    );
  }

  async getAllSettings(): Promise<Record<string, unknown>> {
    return this._call(
      "get_all_settings",
      undefined,
      () => ({ ...this.mockStore.settings })
    );
  }

  // Backup & Restore
  async createBackup(prefix?: string): Promise<BackupRecord> {
    return this._call(
      "create_backup",
      { prefix },
      () => {
        const pfx = prefix || "luma_backup";
        return {
          id: `backup_${Date.now()}`,
          backup_name: `${pfx}_${Date.now()}.luma-backup`,
          file_path: `/data/backups/${pfx}_${Date.now()}.luma-backup`,
          file_size_bytes: 1048576,
          sha256_hash: "mockhash",
          books_count: this.mockStore.books.length,
          annotations_count: this.mockStore.annotations.length,
          bookmarks_count: this.mockStore.bookmarks.length,
          created_at: new Date().toISOString(),
        };
      }
    );
  }

  async listBackups(): Promise<BackupRecord[]> {
    return this._call(
      "list_backups",
      undefined,
      () => []
    );
  }

  async inspectBackup(backupPath: string): Promise<BackupPreview> {
    return this._call(
      "inspect_backup",
      { backupPath },
      () => ({
        manifest: {
          version: 1,
          created_at: new Date().toISOString(),
          books_count: 5,
          annotations_count: 10,
          bookmarks_count: 3,
          settings_count: 2,
        },
        file_size_bytes: 1048576,
        sha256_hash: "mockhash",
      })
    );
  }

  async restoreBackup(backupPath: string): Promise<BackupManifest> {
    return this._call(
      "restore_backup",
      { backupPath },
      () => ({
        version: 1,
        created_at: new Date().toISOString(),
        books_count: 5,
        annotations_count: 10,
        bookmarks_count: 3,
        settings_count: 2,
      })
    );
  }

  // Maintenance
  async reconcileFiles(): Promise<MaintenanceResult> {
    return this._call(
      "maintenance_reconcile_files",
      undefined,
      () => ({ operation: "reconcile_files", items_processed: 0, duration_ms: 5, message: "OK" })
    );
  }

  async rebuildSearchIndex(): Promise<MaintenanceResult> {
    return this._call(
      "maintenance_rebuild_search_index",
      undefined,
      () => ({ operation: "rebuild_search_index", items_processed: this.mockStore.books.length, duration_ms: 10, message: "OK" })
    );
  }

  async cleanupCaches(): Promise<MaintenanceResult> {
    return this._call(
      "maintenance_cleanup_caches",
      undefined,
      () => ({ operation: "cleanup_caches", items_processed: 0, duration_ms: 2, message: "OK" })
    );
  }

  async vacuumDatabase(): Promise<MaintenanceResult> {
    return this._call(
      "maintenance_vacuum_database",
      undefined,
      () => ({ operation: "vacuum_database", items_processed: 1, duration_ms: 15, message: "OK" })
    );
  }

  async maintenanceReconcileFiles(): Promise<MaintenanceResult> {
    return this.reconcileFiles();
  }
  async maintenanceRebuildSearchIndex(): Promise<MaintenanceResult> {
    return this.rebuildSearchIndex();
  }
  async maintenanceCleanupCaches(): Promise<MaintenanceResult> {
    return this.cleanupCaches();
  }
  async maintenanceVacuumDatabase(): Promise<MaintenanceResult> {
    return this.vacuumDatabase();
  }

  // Diagnostics
  async runDiagnostics(): Promise<DiagnosticsReport> {
    return this._call(
      "run_diagnostics",
      undefined,
      () => ({
        overall_status: "healthy",
        timestamp: new Date().toISOString(),
        subsystems: [
          { name: "Database", status: "healthy", details: "Mock in-memory database" },
          { name: "Filesystem", status: "healthy", details: "Mock storage" },
          { name: "Search", status: "healthy", details: "Mock FTS5" },
          { name: "Cache", status: "healthy", details: "Mock cache" },
          { name: "Jobs", status: "healthy", details: "0 active" },
        ],
        metrics: { total_books: this.mockStore.books.length },
      })
    );
  }

  // Jobs
  async getJobProgress(jobId: string): Promise<JobProgress | null> {
    return this._call(
      "get_job_progress",
      { jobId },
      () => null
    );
  }

  async cancelJob(jobId: string): Promise<boolean> {
    return this._call(
      "cancel_job",
      { jobId },
      () => true
    );
  }

  async listRecentJobs(limit?: number): Promise<JobProgress[]> {
    return this._call(
      "list_recent_jobs",
      { limit },
      () => []
    );
  }

  // Event Listeners
  async onDomainEvent<T = unknown>(event: string, callback: (payload: T) => void): Promise<() => void> {
    if (this.isMock()) {
      return () => {};
    }
    try {
      const { listen } = await import("@tauri-apps/api/event");
      const unlisten = await listen<T>(event, (e) => callback(e.payload));
      return unlisten;
    } catch (err) {
      this.logger.error(`Failed to listen to event [${event}]:`, err);
      return () => {};
    }
  }

  async onJobProgress(callback: (progress: JobProgress) => void): Promise<() => void> {
    return this.onDomainEvent("luma://job/progress", callback);
  }

  async onBookImported(callback: (event: unknown) => void): Promise<() => void> {
    return this.onDomainEvent("luma://library/book-imported", callback);
  }

  async onReadingProgressChanged(callback: (event: unknown) => void): Promise<() => void> {
    return this.onDomainEvent("luma://reading/progress-changed", callback);
  }

  async onAnnotationChanged(callback: (event: unknown) => void): Promise<() => void> {
    return this.onDomainEvent("luma://annotation/changed", callback);
  }

  // ============================================================================
  // Knowledge: Notes
  // ============================================================================
  async listNotes(): Promise<Note[]> {
    return this._call("list_notes", undefined, () => {
      if (typeof localStorage !== "undefined") {
        const saved = localStorage.getItem("luma_notes_workspace");
        if (saved) {
          try {
            return JSON.parse(saved);
          } catch (err) {
            this.logger.warn("localStorage notes store is corrupt, returning empty list:", err);
            return [];
          }
        }
      }
      return [];
    });
  }

  async createNote(note: Note): Promise<Note> {
    return this._call("create_note", { note }, () => {
      if (typeof localStorage !== "undefined") {
        const notes = this.listNotesSync();
        const existingIdx = notes.findIndex((n) => n.id === note.id);
        if (existingIdx >= 0) {
          notes[existingIdx] = note;
        } else {
          notes.push(note);
        }
        localStorage.setItem("luma_notes_workspace", JSON.stringify(notes));
      }
      return note;
    });
  }

  async updateNote(note: Note): Promise<Note> {
    return this._call("update_note", { note }, () => {
      if (typeof localStorage !== "undefined") {
        const notes = this.listNotesSync();
        const idx = notes.findIndex((n) => n.id === note.id);
        if (idx >= 0) notes[idx] = note;
        else notes.push(note);
        localStorage.setItem("luma_notes_workspace", JSON.stringify(notes));
      }
      return note;
    });
  }

  async deleteNote(id: string): Promise<void> {
    return this._call("delete_note", { id }, () => {
      if (typeof localStorage !== "undefined") {
        const notes = this.listNotesSync().filter((n) => n.id !== id);
        localStorage.setItem("luma_notes_workspace", JSON.stringify(notes));
      }
    });
  }

  // ============================================================================
  // Knowledge: Flashcards & Reviews
  // ============================================================================
  async listFlashcards(): Promise<Flashcard[]> {
    return this._call("list_flashcards", undefined, () => {
      if (typeof localStorage !== "undefined") {
        const saved = localStorage.getItem("luma_flashcards");
        if (saved) {
          try {
            return JSON.parse(saved);
          } catch {
            return [];
          }
        }
      }
      return [];
    });
  }

  async createFlashcard(flashcard: Flashcard): Promise<Flashcard> {
    return this._call("create_flashcard", { flashcard }, () => {
      if (typeof localStorage !== "undefined") {
        const cards = this.listFlashcardsSync();
        const existingIdx = cards.findIndex((c) => c.id === flashcard.id);
        if (existingIdx >= 0) {
          cards[existingIdx] = flashcard;
        } else {
          cards.push(flashcard);
        }
        localStorage.setItem("luma_flashcards", JSON.stringify(cards));
      }
      return flashcard;
    });
  }

  async recordStudyReview(review: StudyReview): Promise<StudyReview> {
    return this._call("record_study_review", { review }, () => review);
  }

  async deleteFlashcard(id: string): Promise<void> {
    return this._call("delete_flashcard", { id }, () => {
      if (typeof localStorage !== "undefined") {
        const cards = this.listFlashcardsSync().filter((c) => c.id !== id);
        localStorage.setItem("luma_flashcards", JSON.stringify(cards));
      }
    });
  }

  // ============================================================================
  // Knowledge: Research Workspace
  // ============================================================================
  private mockResearchProjects: ResearchProject[] = [];
  private mockResearchQuestions: ResearchQuestion[] = [];
  private mockResearchEvidence: ResearchEvidence[] = [];

  async listResearchProjects(): Promise<ResearchProject[]> {
    return this._call("list_research_projects", undefined, () => [...this.mockResearchProjects]);
  }

  async createResearchProject(project: ResearchProject): Promise<ResearchProject> {
    return this._call("create_research_project", { project }, () => {
      this.mockResearchProjects.unshift(project);
      return project;
    });
  }

  async deleteResearchProject(id: string): Promise<void> {
    return this._call("delete_research_project", { id }, () => {
      this.mockResearchProjects = this.mockResearchProjects.filter((p) => p.id !== id);
      this.mockResearchQuestions = this.mockResearchQuestions.filter((q) => q.project_id !== id);
      this.mockResearchEvidence = this.mockResearchEvidence.filter((e) => e.project_id !== id);
    });
  }

  async listResearchQuestions(projectId: string): Promise<ResearchQuestion[]> {
    return this._call("list_research_questions", { projectId }, () =>
      this.mockResearchQuestions.filter((q) => q.project_id === projectId)
    );
  }

  async createResearchQuestion(question: ResearchQuestion): Promise<ResearchQuestion> {
    return this._call("create_research_question", { question }, () => {
      this.mockResearchQuestions.push(question);
      return question;
    });
  }

  async listResearchEvidence(projectId: string): Promise<ResearchEvidence[]> {
    return this._call("list_research_evidence", { projectId }, () =>
      this.mockResearchEvidence.filter((e) => e.project_id === projectId)
    );
  }

  async createResearchEvidence(evidence: ResearchEvidence): Promise<ResearchEvidence> {
    return this._call("create_research_evidence", { evidence }, () => {
      this.mockResearchEvidence.push(evidence);
      return evidence;
    });
  }

  async deleteResearchEvidence(id: string): Promise<void> {
    return this._call("delete_research_evidence", { id }, () => {
      this.mockResearchEvidence = this.mockResearchEvidence.filter((e) => e.id !== id);
    });
  }

  async saveResearchDraft(draft: ResearchDraft): Promise<ResearchDraft> {
    return this._call("save_research_draft", { draft }, () => draft);
  }

  async getResearchDraft(projectId: string): Promise<ResearchDraft | null> {
    return this._call("get_research_draft", { projectId }, () => null);
  }

  // ============================================================================
  // Reading Sessions & Real Analytics
  // ============================================================================
  async startReadingSession(bookId: string, startProgress: number): Promise<ReadingSession> {
    return this._call(
      "start_reading_session",
      { bookId, startProgress },
      () => ({
        id: `sess_${Date.now()}`,
        book_id: bookId,
        device_id: "local_dev",
        started_at: new Date().toISOString(),
        ended_at: null,
        duration_seconds: 0,
        start_progress_pct: startProgress,
        end_progress_pct: startProgress,
      })
    );
  }

  async completeReadingSession(
    sessionId: string,
    endProgress: number,
    durationSeconds: number
  ): Promise<void> {
    return this._call(
      "complete_reading_session",
      { sessionId, endProgress, durationSeconds },
      () => {}
    );
  }

  async getReadingAnalytics(): Promise<ReadingAnalytics> {
    return this._call("get_reading_analytics", undefined, () => ({
      total_reading_time_seconds: 0,
      weekly_reading_seconds: 0,
      books_completed_count: this.mockStore.books.filter((b) => b.reading_status === "completed").length,
      daily_reading_minutes_last_28_days: Array.from({ length: 28 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (27 - i));
        return {
          date: d.toISOString().substring(0, 10),
          minutes: 0,
          intensity: 0,
        };
      }),
      recent_sessions: [],
      time_focus_data: [0, 0, 0, 0, 0, 0],
    }));
  }

  // ============================================================================
  // Legacy LocalStorage -> SQLite Migration
  // ============================================================================
  async migrateLegacyKnowledge(): Promise<void> {
    if (typeof localStorage === "undefined") return;
    const migrationFlag = localStorage.getItem("luma_knowledge_migrated_v1");
    if (migrationFlag === "true") return;

    try {
      // 1. Migrate Notes
      const rawNotes = localStorage.getItem("luma_notes_workspace");
      if (rawNotes) {
        const notes = JSON.parse(rawNotes);
        if (Array.isArray(notes)) {
          for (const n of notes) {
            const noteObj: Note = {
              id: n.id || `note_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              book_id: n.book_id || null,
              annotation_id: n.annotation_id || null,
              source_type: n.source_type || "Book",
              source_title: n.source_title || n.sourceTitle || "",
              title: n.title || "Untitled Note",
              content: n.content || "",
              quote: n.quote || null,
              created_at: n.created_at || new Date().toISOString(),
              updated_at: n.updated_at || new Date().toISOString(),
              is_deleted: false,
            };
            await this.createNote(noteObj);
          }
        }
      }

      // 2. Migrate Flashcards
      const rawCards = localStorage.getItem("luma_flashcards");
      if (rawCards) {
        const cards = JSON.parse(rawCards);
        if (Array.isArray(cards)) {
          for (const c of cards) {
            const cardObj: Flashcard = {
              id: c.id || `card_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              front: c.front || "",
              back: c.back || "",
              source_book_id: c.source_book_id || null,
              source_annotation_id: c.source_annotation_id || null,
              deck_id: c.deck_id || "default",
              state: c.state || "new",
              interval_days: c.interval_days ?? c.intervalDays ?? 1,
              ease_factor: c.ease_factor ?? c.easeFactor ?? 2.5,
              repetitions: c.repetitions ?? 0,
              due_at: c.due_at || c.dueAt || new Date().toISOString(),
              last_reviewed_at: c.last_reviewed_at || c.lastReviewedAt || null,
              created_at: c.created_at || new Date().toISOString(),
              updated_at: c.updated_at || new Date().toISOString(),
              is_deleted: false,
            };
            await this.createFlashcard(cardObj);
          }
        }
      }

      localStorage.setItem("luma_knowledge_migrated_v1", "true");
      this.logger.info("Successfully migrated legacy localStorage knowledge to SQLite.");
    } catch (e) {
      this.logger.error("Failed during legacy knowledge migration:", e);
    }
  }

  private persistMockAnnotations(): void {
    writeMockStorage(MOCK_STORAGE_KEYS.annotations, this.mockStore.annotations);
  }

  private persistMockBookmarks(): void {
    writeMockStorage(MOCK_STORAGE_KEYS.bookmarks, this.mockStore.bookmarks);
  }

  private persistMockLibraryOverrides(): void {
    writeMockStorage(MOCK_STORAGE_KEYS.libraryOverrides, this.mockStore.bookOverrides);
  }

  private persistMockCollections(): void {
    writeMockStorage(MOCK_STORAGE_KEYS.collections, this.mockStore.collections);
  }

  private persistMockTags(): void {
    writeMockStorage(MOCK_STORAGE_KEYS.tags, this.mockStore.tags);
    writeMockStorage(MOCK_STORAGE_KEYS.bookTags, this.mockStore.bookTags);
  }

  /** Only imported books are persisted; the seeded catalogue stays immutable. */
  private persistMockImportedBooks(): void {
    writeMockStorage(
      MOCK_STORAGE_KEYS.importedBooks,
      this.mockStore.books.filter((b) => b.id.startsWith("book_mock_"))
    );
  }

  private listNotesSync(): Note[] {
    if (typeof localStorage === "undefined") return [];
    const saved = localStorage.getItem("luma_notes_workspace");
    try {
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }

  private listFlashcardsSync(): Flashcard[] {
    if (typeof localStorage === "undefined") return [];
    const saved = localStorage.getItem("luma_flashcards");
    try {
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }
}

// ============================================================================
// 5. Singleton Factory & Exports (100% Backward-Compatible)
// ============================================================================

let _instance: LumaApiClient | null = null;

export function createLumaApi(config?: LumaApiConfig): LumaApiClient {
  if (!_instance || config) {
    _instance = new LumaApiClient(config);
  }
  return _instance;
}

export function resetLumaApi(): void {
  _instance = null;
}

export const LumaApi = createLumaApi();
