import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { BookOpen } from "lucide-react";
import { useReaderStore } from "../../state/readerContext";
import { DocumentRange } from "@luma/shared-types";
import { TextSelectionToolbar } from "./TextSelectionToolbar";
import {
  applyHighlightsAndSearch,
  buildCharMapping,
  serializeRangeToDocumentRange,
} from "./highlightEngine";
import { sanitizeHtml } from "../../lib/sanitizeHtml";

export const EpubReaderView: React.FC = () => {
  const currentChapter = useReaderStore((s) => s.currentChapter);
  const annotations = useReaderStore((s) => s.annotations);
  const currentSpineIndex = useReaderStore((s) => s.currentSpineIndex);
  const documentData = useReaderStore((s) => s.documentData);
  const settings = useReaderStore((s) => s.settings);
  const searchQuery = useReaderStore((s) => s.searchQuery);
  const createHighlight = useReaderStore((s) => s.createHighlight);
  const toggleBookmark = useReaderStore((s) => s.toggleBookmark);
  const pendingScrollLocator = useReaderStore((s) => s.pendingScrollLocator);
  const clearPendingScrollLocator = useReaderStore((s) => s.clearPendingScrollLocator);

  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const highlightRingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectionPos, setSelectionPos] = useState<{ top: number; left: number } | null>(null);
  const [selectedText, setSelectedText] = useState<string>("");
  const [prefixContext, setPrefixContext] = useState<string>("");
  const [suffixContext, setSuffixContext] = useState<string>("");
  const [activeDocRange, setActiveDocRange] = useState<DocumentRange | null>(null);
  const [footnotePopover, setFootnotePopover] = useState<{ text: string; x: number; y: number } | null>(null);

  const totalSpines = documentData?.total_pages_or_spines || 1;

  const scrollToLocator = useCallback((loc: string) => {
    if (!containerRef.current || !loc) return;

    const container = containerRef.current;
    // Locators such as epubcfi(...) are not valid CSS selectors, so every query
    // goes through this guard instead of throwing.
    const safeQuery = (selector: string): Element | null => {
      try {
        return container.querySelector(selector);
      } catch {
        return null;
      }
    };

    // 1. Direct attribute selectors (annotation id, heading id, data-node-id).
    let targetEl =
      safeQuery(`[data-annotation-id="${loc}"]`) ||
      safeQuery(`[data-node-id="${loc}"]`) ||
      (/^[A-Za-z][\w:.-]*$/.test(loc) ? safeQuery(`#${loc}`) : null);

    // 2. Hash selector
    if (!targetEl && loc.startsWith("#")) {
      targetEl = safeQuery(loc);
    }

    // 3. Search locator / character offset resolution (EPUB CFI, TXT/MD/HTML offset)
    if (!targetEl) {
      const cfiOffsetMatch = loc.match(/epubcfi\(\/6\/\d+!\/4\/(\d+):0\)/);
      const textOffsetMatch = loc.match(/(?:(?:md:|html:)?offset[=:])(\d+)/);
      const offsetStr = cfiOffsetMatch?.[1] ?? textOffsetMatch?.[1];

      if (offsetStr !== undefined) {
        const targetOffset = parseInt(offsetStr, 10);
        const searchMarks = Array.from(
          containerRef.current.querySelectorAll<HTMLElement>("mark.luma-search-hit[data-char-offset]")
        );

        if (searchMarks.length > 0 && searchMarks[0]) {
          let closest: HTMLElement = searchMarks[0];
          let minDiff = Math.abs(parseInt(closest.getAttribute("data-char-offset") || "0", 10) - targetOffset);
          for (const sm of searchMarks) {
            const diff = Math.abs(parseInt(sm.getAttribute("data-char-offset") || "0", 10) - targetOffset);
            if (diff < minDiff) {
              minDiff = diff;
              closest = sm;
            }
          }
          targetEl = closest;
        } else if (contentRef.current) {
          // Independent of rendered search marks: resolve character offset directly in DOM
          const mapping = buildCharMapping(contentRef.current);
          if (mapping.rawToNode.length > 0) {
            const clamped = Math.max(0, Math.min(mapping.rawToNode.length - 1, targetOffset));
            const entry = mapping.rawToNode[clamped];
            if (entry) {
              targetEl = entry.node.parentElement;
            }
          }
        }
      }
    }

    // 4. Fallback for search-N or generic search matches
    if (!targetEl && (loc.startsWith("search-") || loc.includes("search"))) {
      targetEl = containerRef.current.querySelector("mark.luma-search-hit");
    }

    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      targetEl.classList.add("ring-2", "ring-amber-500", "animate-pulse");
      if (highlightRingTimerRef.current) {
        clearTimeout(highlightRingTimerRef.current);
      }
      const elToClear = targetEl;
      highlightRingTimerRef.current = setTimeout(() => {
        elToClear.classList.remove("ring-2", "ring-amber-500", "animate-pulse");
        highlightRingTimerRef.current = null;
      }, 2000);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (highlightRingTimerRef.current) {
        clearTimeout(highlightRingTimerRef.current);
        highlightRingTimerRef.current = null;
      }
    };
  }, []);

  // Re-apply DOM highlights whenever content, annotations, spine index, or search query changes
  useEffect(() => {
    if (contentRef.current && currentChapter?.html_content) {
      applyHighlightsAndSearch(contentRef.current, annotations, currentSpineIndex, searchQuery);
      if (pendingScrollLocator) {
        const loc = pendingScrollLocator;
        requestAnimationFrame(() => {
          scrollToLocator(loc);
          clearPendingScrollLocator();
        });
      }
    }
  }, [currentChapter, annotations, currentSpineIndex, searchQuery, pendingScrollLocator, scrollToLocator, clearPendingScrollLocator]);

  // Listen for scroll-to events (TOC jumps, search match jumps, bookmark jumps)
  useEffect(() => {
    const handleScrollTo = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.locator) return;
      scrollToLocator(detail.locator);
    };

    window.addEventListener("luma-reader-scroll-to", handleScrollTo);
    return () => window.removeEventListener("luma-reader-scroll-to", handleScrollTo);
  }, [scrollToLocator]);

  // Text selection listener with multi-node DOM context extraction (supports pointer + keyboard selection)
  const handleMouseUp = useCallback(() => {
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && activeEl.closest('[data-selection-toolbar="true"]')) {
      return;
    }

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      setSelectionPos(null);
      setSelectedText("");
      setActiveDocRange(null);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!contentRef.current || !contentRef.current.contains(range.commonAncestorContainer)) {
      return;
    }

    const text = range.toString();
    if (!text || text.trim().length === 0) {
      setSelectionPos(null);
      setSelectedText("");
      setActiveDocRange(null);
      return;
    }

    const rect = range.getBoundingClientRect();
    const docRange = serializeRangeToDocumentRange(contentRef.current, range, currentSpineIndex);

    let prefix = "";
    let suffix = "";
    try {
      const parentBlock =
        range.startContainer.parentElement?.closest("p, div, section, h1, h2, h3, h4, h5, h6") ||
        contentRef.current;

      if (parentBlock) {
        const preRange = document.createRange();
        preRange.setStart(parentBlock, 0);
        preRange.setEnd(range.startContainer, range.startOffset);
        prefix = preRange.toString().slice(-40);

        const postRange = document.createRange();
        postRange.setStart(range.endContainer, range.endOffset);
        postRange.setEnd(parentBlock, parentBlock.childNodes.length);
        suffix = postRange.toString().slice(0, 40);
      }
    } catch {
      if (currentChapter?.text_content) {
        const fullText = currentChapter.text_content;
        const idx = fullText.indexOf(text);
        if (idx !== -1) {
          prefix = fullText.substring(Math.max(0, idx - 40), idx);
          suffix = fullText.substring(idx + text.length, Math.min(fullText.length, idx + text.length + 40));
        }
      }
    }

    setPrefixContext(prefix);
    setSuffixContext(suffix);
    setSelectedText(text);
    setActiveDocRange(docRange);
    setSelectionPos({
      top: rect.top,
      left: rect.left + rect.width / 2,
    });
  }, [currentChapter, currentSpineIndex]);

  useEffect(() => {
    let timer: number | undefined;
    const onSelectionChange = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        handleMouseUp();
      }, 120);
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", onSelectionChange);
    };
  }, [handleMouseUp]);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const link = target.closest("a");
    if (link && link.hash) {
      e.preventDefault();
      const targetEl = containerRef.current?.querySelector(link.hash);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth" });
        setFootnotePopover({
          text: targetEl.textContent || "Footnote content",
          x: e.clientX,
          y: e.clientY - 40,
        });
      }
    } else {
      setFootnotePopover(null);
    }
  };

  // Scroll to top on chapter change
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [currentSpineIndex]);

  const fontFamilies = {
    serif: 'Lora, "Playfair Display", Georgia, "Times New Roman", serif',
    sans: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", Menlo, Monaco, Consolas, monospace',
  };

  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((currentSpineIndex + 1) / totalSpines) * 100))
  );

  const getChapterProgressLabel = () => {
    return currentChapter?.title || `Section ${currentSpineIndex + 1} of ${totalSpines}`;
  };

  const defaultTheme = { bg: "bg-[#FAF7F2]", text: "text-[#1C1917]", prose: "text-[#292524]" };
  const themeStyles: Record<string, { bg: string; text: string; prose: string }> = {
    light: defaultTheme,
    sepia: { bg: "bg-[#F5EFE6]", text: "text-[#3D3028]", prose: "text-[#3D3028]" },
    paper: { bg: "bg-[#EAEFEF]", text: "text-[#1F2937]", prose: "text-[#1F2937]" },
    dark: { bg: "bg-[#18181B]", text: "text-[#F5F1EA]", prose: "text-[#E4DED3]" },
    eink: { bg: "bg-[#FFFFFF]", text: "text-[#000000]", prose: "text-[#000000]" },
  };
  const currentTheme = themeStyles[settings.theme] ?? defaultTheme;
  const maxWidthClass =
    settings.marginHorizontal === 64
      ? "max-w-xl"
      : settings.marginHorizontal === 16
      ? "max-w-4xl"
      : "max-w-2xl";

  const selectedFont = fontFamilies[settings.fontFamily] || fontFamilies.serif;

  const sanitizedChapterHtml = useMemo(
    () => (currentChapter?.html_content ? sanitizeHtml(currentChapter.html_content) : ""),
    [currentChapter?.html_content]
  );

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center overflow-hidden select-text ${currentTheme.bg} ${currentTheme.text}`}
      onMouseUp={handleMouseUp}
      onKeyUp={handleMouseUp}
      onClick={handleContentClick}
    >
      {/* Floating Selection Toolbar */}
      <TextSelectionToolbar
        position={selectionPos}
        selectedText={selectedText}
        onHighlight={(colorHex, note) => {
          createHighlight(
            colorHex,
            selectedText,
            prefixContext,
            suffixContext,
            note,
            undefined,
            activeDocRange || undefined
          );
          window.getSelection()?.removeAllRanges();
          setSelectionPos(null);
          setActiveDocRange(null);
        }}
        onBookmark={toggleBookmark}
        onClose={() => {
          setSelectionPos(null);
          setActiveDocRange(null);
        }}
      />

      {/* Footnote Reference Popover */}
      {footnotePopover && (
        <div
          style={{ top: `${footnotePopover.y}px`, left: `${footnotePopover.x}px` }}
          className="fixed z-50 transform -translate-x-1/2 -translate-y-full mb-2 bg-[#18181B] text-white rounded-xl p-3 shadow-2xl max-w-sm text-xs animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="font-semibold text-amber-300 mb-1">Footnote Reference</div>
          <p className="line-clamp-4 text-stone-200">{footnotePopover.text}</p>
        </div>
      )}

      {/* Main Reading Viewport */}
      <div
        ref={containerRef}
        className="w-full flex-1 overflow-y-auto px-8 py-12 flex justify-center scroll-smooth"
      >
        <div
          className={`w-full ${maxWidthClass} transition-all duration-150 leading-relaxed font-book ${currentTheme.prose}`}
          style={{
            fontSize: `${settings.fontSize || 16}px`,
            lineHeight: settings.lineHeight || 1.8,
            fontFamily: selectedFont,
            // @ts-expect-error CSS variable
            "--reader-font-family": selectedFont,
            "--reader-font-size": `${settings.fontSize || 16}px`,
            "--reader-line-height": `${settings.lineHeight || 1.8}`,
          }}
        >
          {currentChapter ? (
            <div
              ref={contentRef}
              tabIndex={0}
              aria-label="Document reading content"
              className="prose-reader text-justify focus:outline-none"
              dangerouslySetInnerHTML={{ __html: sanitizedChapterHtml }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-[#78716C]">
              <BookOpen className="w-10 h-10 mb-3 animate-pulse text-[#8C8275]" />
              <p className="text-xs">Loading reading content...</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Progress Bar Footer */}
      <footer className="w-full h-10 border-t border-[#E5DFD3] bg-[#FAF7F2] px-8 flex items-center justify-between z-20 select-none flex-shrink-0">
        <span className="text-[11px] font-medium text-[#78716C]">
          {getChapterProgressLabel()}
        </span>

        {/* Center Progress Rail */}
        <div className="flex-1 max-w-md mx-8">
          <div className="w-full h-[2px] bg-[#E5DFD3] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#18181B] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <span className="text-[11px] font-mono text-[#78716C]">{progressPercent}%</span>
      </footer>
    </div>
  );
};
