import React, { useEffect } from "react";
import {
  ArrowLeft,
  ListTree,
  Highlighter,
  Bookmark as BookmarkIcon,
  Search,
  Maximize,
  Minimize,
  CheckCircle2,
  Sun,
  Moon,
} from "lucide-react";
import { Book } from "@luma/shared-types";
import { useReaderStore } from "../../state/readerContext";
import { ReaderSidebar } from "./ReaderSidebar";
import { TypographySettingsDrawer } from "./TypographySettingsDrawer";
import { ErrorBoundary } from "../../app/ErrorBoundary";
import { perfTelemetry } from "../../lib/perfTelemetry";
import { EInkReaderView } from "./EInkReaderView";

type EngineComponent = React.ComponentType;

// Engines are split into their own chunks but resolved into state, never through
// React.lazy/Suspense: the appearance panel can switch themes at any moment, and
// a theme switch must never wait on a chunk or render a Suspense fallback.
const loadEngine = (format: string | undefined): Promise<EngineComponent> => {
  if (format === "pdf") {
    return import("./PdfReaderView").then((m) => m.PdfReaderView);
  }
  if (format === "cbz" || format === "cbr") {
    return import("./CbzReaderView").then((m) => m.CbzReaderView);
  }
  return import("./EpubReaderView").then((m) => m.EpubReaderView);
};

export interface ReaderViewProps {
  book: Book;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  book,
  isDarkMode: propsDarkMode,
  onToggleDarkMode,
}) => {
  useEffect(() => {
    perfTelemetry.mark("LUMA_PERF_READER_VISIBLE", { bookId: book.id });
  }, [book.id]);

  const closeReader = useReaderStore((s) => s.closeReader);

  const loading = useReaderStore((s) => s.loading);
  const documentData = useReaderStore((s) => s.documentData);
  const readingProgress = useReaderStore((s) => s.readingProgress);
  const bookmarks = useReaderStore((s) => s.bookmarks);
  const sidebarTab = useReaderStore((s) => s.sidebarTab);
  const setSidebarTab = useReaderStore((s) => s.setSidebarTab);
  const toggleTypography = useReaderStore((s) => s.toggleTypography);
  const toggleBookmark = useReaderStore((s) => s.toggleBookmark);
  const statusMessage = useReaderStore((s) => s.statusMessage);
  const loadChapter = useReaderStore((s) => s.loadChapter);
  const currentSpineIndex = useReaderStore((s) => s.currentSpineIndex);
  const currentPdfPage = useReaderStore((s) => s.currentPdfPage);
  const loadPdfPage = useReaderStore((s) => s.loadPdfPage);
  const settings = useReaderStore((s) => s.settings);
  const updateSettings = useReaderStore((s) => s.updateSettings);

  const isDarkMode = propsDarkMode !== undefined ? propsDarkMode : settings.theme === "dark";

  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [EngineView, setEngineView] = React.useState<EngineComponent | null>(null);
  const documentFormat = documentData?.file.format;

  useEffect(() => {
    if (!documentFormat) {
      setEngineView(null);
      return;
    }
    let active = true;
    setEngineView(null);
    loadEngine(documentFormat).then((component) => {
      if (active) setEngineView(() => component);
    });
    return () => {
      active = false;
    };
  }, [documentFormat]);

  const isCurrentBookmarked =
    readingProgress && bookmarks.some((b) => b.locator === readingProgress.current_locator);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "escape":
          if (sidebarTab) setSidebarTab(null);
          else closeReader();
          break;
        case "b":
          toggleBookmark();
          break;
        case "t":
          setSidebarTab(sidebarTab === "toc" ? null : "toc");
          break;
        case "a":
          setSidebarTab(sidebarTab === "annotations" ? null : "annotations");
          break;
        case "f":
          setSidebarTab(sidebarTab === "search" ? null : "search");
          break;
        case "arrowleft":
          if (documentData?.file.format === "pdf") {
            if (currentPdfPage > 1) loadPdfPage(currentPdfPage - 1);
          } else {
            if (currentSpineIndex > 0) loadChapter(currentSpineIndex - 1);
          }
          break;
        case "arrowright":
          if (documentData?.file.format === "pdf") {
            if (documentData && currentPdfPage < (documentData.total_pages_or_spines || 1)) {
              loadPdfPage(currentPdfPage + 1);
            }
          } else {
            if (documentData && currentSpineIndex < (documentData.total_pages_or_spines || 1) - 1) {
              loadChapter(currentSpineIndex + 1);
            }
          }
          break;

      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarTab, currentSpineIndex, currentPdfPage, documentData]);


  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const isPdf = documentData?.file.format === "pdf";
  const isCbz = documentData?.file.format === "cbz" || documentData?.file.format === "cbr";

  return (
    <div className="relative w-full h-full flex flex-col bg-[#FAF7F2] dark:bg-[#141312] text-[#1C1917] dark:text-[#F5F1EA] overflow-hidden">
      {/* Status Toast Notification */}
      {statusMessage && (
        <div className="fixed top-16 left-1/2 transform -translate-x-1/2 z-50 bg-[#18181B] dark:bg-[#27272A] text-white text-xs px-4 py-2 rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150 font-medium border border-transparent dark:border-white/10">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {statusMessage}
        </div>
      )}

      {/* Top Reader Navigation Bar matching Screen 3 & Screen 5 */}
      <header className="h-12 border-b border-[#18181B]/15 dark:border-white/15 bg-[#FAF7F2] dark:bg-[#18181B] px-6 flex items-center justify-between z-30 flex-shrink-0 shadow-2xs">
        {/* Left: Back to Library or Back to Reader */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => {
              if (sidebarTab) {
                setSidebarTab(null);
              } else {
                closeReader();
              }
            }}
            className="flex items-center gap-1.5 py-1 text-xs font-medium text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] transition-colors"
            title="Return to Library (Esc)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{sidebarTab ? "Reader" : "Library"}</span>
          </button>
        </div>

        {/* Center: Book Title in editorial serif */}
        <div className="absolute left-1/2 -translate-x-1/2 pointer-events-none text-center">
          <h1 className="font-serif text-sm font-bold text-[#1C1917] dark:text-[#F5F1EA] tracking-tight truncate max-w-sm sm:max-w-md">
            {book.title}
          </h1>
        </div>

        {/* Right: Reader Action Controls (Theme, Typography, ToC, Annotations, Search, Bookmark) */}
        <div className="flex items-center gap-1">
          {/* Dark Mode Toggle Button */}
          <button
            onClick={() => {
              if (onToggleDarkMode) {
                onToggleDarkMode();
              } else {
                updateSettings({ theme: isDarkMode ? "light" : "dark" });
              }
            }}
            className={`p-1.5 rounded-md transition-colors ${
              isDarkMode
                ? "text-amber-400 hover:bg-[#27272A]"
                : "text-[#78716C] hover:text-[#18181B] hover:bg-[#EFEAE1]"
            }`}
            title={isDarkMode ? "Switch to Light Theme" : "Switch to Dark Theme"}
            aria-label={isDarkMode ? "Switch to Light Theme" : "Switch to Dark Theme"}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Typography Settings (TT icon) */}
          <button
            type="button"
            onClick={toggleTypography}
            className="p-1.5 rounded-md text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A] transition-colors font-serif font-bold text-xs"
            title="Reading Settings & Themes"
            aria-label="Reading Settings & Themes"
          >
            <span className="text-xs tracking-tighter">TT</span>
          </button>

          {/* Table of Contents */}
          <button
            type="button"
            onClick={() => setSidebarTab(sidebarTab === "toc" ? null : "toc")}
            className={`p-1.5 rounded-md transition-colors ${
              sidebarTab === "toc"
                ? "bg-[#E4DED3] dark:bg-[#27272A] text-[#18181B] dark:text-[#F5F1EA]"
                : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A]"
            }`}
            title="Table of Contents (T)"
            aria-label="Table of Contents"
            aria-pressed={sidebarTab === "toc"}
          >
            <ListTree className="w-4 h-4" />
          </button>

          {/* Annotations & Notes */}
          <button
            type="button"
            onClick={() => setSidebarTab(sidebarTab === "annotations" ? null : "annotations")}
            className={`p-1.5 rounded-md transition-colors ${
              sidebarTab === "annotations"
                ? "bg-[#E4DED3] dark:bg-[#27272A] text-[#18181B] dark:text-[#F5F1EA]"
                : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A]"
            }`}
            title="Annotations & Notes (A)"
            aria-label="Annotations & Notes"
            aria-pressed={sidebarTab === "annotations"}
          >
            <Highlighter className="w-4 h-4" />
          </button>

          {/* In-Doc Search */}
          <button
            type="button"
            onClick={() => setSidebarTab(sidebarTab === "search" ? null : "search")}
            className={`p-1.5 rounded-md transition-colors ${
              sidebarTab === "search"
                ? "bg-[#E4DED3] dark:bg-[#27272A] text-[#18181B] dark:text-[#F5F1EA]"
                : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A]"
            }`}
            title="Search in Document (F)"
            aria-label="Search in Document"
            aria-pressed={sidebarTab === "search"}
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Bookmark Current Page */}
          <button
            type="button"
            onClick={toggleBookmark}
            className={`p-1.5 rounded-md transition-colors ${
              isCurrentBookmarked
                ? "text-amber-500 hover:bg-amber-100/50 dark:hover:bg-amber-900/30"
                : "text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A]"
            }`}
            title={isCurrentBookmarked ? "Remove bookmark" : "Bookmark this location (B)"}
            aria-label={isCurrentBookmarked ? "Remove bookmark" : "Bookmark this location"}
            aria-pressed={!!isCurrentBookmarked}
          >
            <BookmarkIcon className={`w-4 h-4 ${isCurrentBookmarked ? "fill-amber-500" : ""}`} />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-md text-[#78716C] dark:text-[#A1A1AA] hover:text-[#18181B] dark:hover:text-[#F5F1EA] hover:bg-[#EFEAE1] dark:hover:bg-[#27272A] transition-colors hidden sm:block"
            title="Toggle Fullscreen"
            aria-label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Collapsible Tabbed Sidebar (Screen 5) */}
        <ReaderSidebar />

        {/* Floating Typography Settings Drawer */}
        <TypographySettingsDrawer />

        {/* Document Engine Viewport */}
        <main className="flex-1 h-full overflow-hidden flex flex-col relative bg-[#FAF7F2] dark:bg-[#141312]">
          <ErrorBoundary fallbackTitle="Document failed to render" onReset={closeReader}>
            {!documentData ? (
              loading ? (
                <div className="flex-1 flex items-center justify-center text-xs text-[#78716C] dark:text-[#A8A29E]" role="status" aria-live="polite">
                  Opening document...
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center" role="alert">
                  <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F1EA]">
                    {statusMessage || "Unable to open this document."}
                  </p>
                  <button
                    type="button"
                    onClick={closeReader}
                    className="px-4 py-2 rounded-lg bg-[#18181B] text-white dark:bg-[#F2C14E] dark:text-[#141312] text-xs font-semibold"
                  >
                    Return to Library
                  </button>
                </div>
              )
            ) : (
              // The format engine stays mounted underneath while E-Ink is shown.
              // Theme switches therefore never remount or reload an engine:
              // E-Ink is eager and overlaid, and revealing the engine again is a
              // pure visibility change. No Suspense boundary exists in this tree.
              <div className="relative flex-1 min-h-0">
                <div
                  className="h-full flex flex-col"
                  data-reader-engine={isPdf ? "pdf" : isCbz ? "cbz" : "epub"}
                >
                  {EngineView ? (
                    <EngineView />
                  ) : (
                    <div
                      className="flex-1 flex items-center justify-center text-xs text-[#78716C] dark:text-[#A8A29E]"
                      role="status"
                      aria-live="polite"
                    >
                      Opening document...
                    </div>
                  )}
                </div>

                {settings.theme === "eink" && (
                  <div className="absolute inset-0 z-20 bg-[#FFFFFF]" data-reader-engine="eink">
                    <EInkReaderView />
                  </div>
                )}
              </div>
            )}
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

