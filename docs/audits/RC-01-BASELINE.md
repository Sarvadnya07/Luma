# LUMA RC-01 — Baseline & Defect Revalidation

**Branch:** `main`  
**HEAD Commit:** `6f77c82a5fc8a76828c7fc5615545464ecfc3b72`  
**Toolchain:** Rust `1.97.1`, Node `v26.2.0`, pnpm `11.20.0`, `pdfjs-dist` `^6.3.289`, React `18.3.1`, TypeScript `5.6.0`, Tauri `2.0`.  
**Date:** 2026-11-28

---

## Defect Revalidation Summary

| Area | Defect / Requirement | Classification | Verified Root Cause & Evidence |
| :--- | :--- | :--- | :--- |
| **5.1** | PDF visual rendering independence | **CONFIRMED** | `apps/desktop/src/features/reader/PdfPageCanvas.tsx:297-384`: `page.getTextContent()` and `textLayerTask.render()` execute inside the same `try/catch` as `page.render()`. Any text-extraction or TextLayer failure sets `renderState = "error"`, hiding the canvas (`opacity-0`) even when visual rendering succeeds. |
| **5.2 / 5.3** | PDF.js TextLayer API & geometry | **PARTIALLY FIXED / VERIFY** | `PdfPageCanvas.tsx:354-368` uses official `pdfjs-dist` `TextLayer` (`@import "pdfjs-dist/web/pdf_viewer.css"` in `index.css:1`). Needs verification against `pdfjs-dist@6.3.289` CSS variables (`--total-scale-factor` vs `--scale-factor`), page rotation, and canvas-to-textLayer alignment. |
| **6 / G03-01** | Exact PDF annotation highlighting | **CONFIRMED** | `PdfReaderView.tsx:223-225` calls `createHighlight(colorHex, selectedText, undefined, undefined, note, selectedPageNum)` with no `prefix`, `suffix`, or `documentRange`/positional offsets. `PdfPageCanvas.tsx:226-251` re-derives highlights via `findBestMatch(normalizedText, normQuote, null, null)`, which always highlights the first occurrence when identical phrases appear on a page. |
| **7** | EPUB cross-node selection & annotation integrity | **ALREADY FIXED (verified)** | `highlightEngine.ts` (`buildCharMapping`, `serializeRangeToDocumentRange`, `applyHighlightsAndSearch`) maps DOM `Range` to normalized/raw offsets, splits text nodes atomically, and disambiguates with `prefix`/`suffix`. |
| **8** | EPUB typography control | **PARTIALLY FIXED** | `EpubReaderView.tsx:298-306` sets `--reader-font-family`, `--reader-font-size`, `--reader-line-height` and `index.css:181-235` styles `.prose-reader` `p, div, blockquote, h1-h3`, but `h4-h6`, `li`, `td`, `th`, and inline-styled `span`/`a` elements lack consistent inheritance/overrides for `font-size` and `line-height`. |
| **9 / G03-07** | Search & locator navigation | **CONFIRMED** | `EpubReaderView.tsx:54-77` `scrollToLocator` resolves `epubcfi` / `offset` only against rendered `mark.luma-search-hit[data-char-offset]` elements; if search marks are absent, sub-chapter locator jumps silently no-op. `PdfReaderView.tsx` also lacks `pendingScrollLocator` / match-scroll support. |
| **10 / G03-03** | Reader settings & persistence | **CONFIRMED** | `readerState.ts:201-204, 501-516` only persists `luma_theme` in `localStorage`; `fontSize`, `fontFamily`, `lineHeight`, `marginHorizontal`, and `theme` are never loaded from or persisted via `LumaApi.getSetting` / `LumaApi.setSetting`. |
| **11 / G02-13 / G03-04 / G03-05** | Async reader lifecycle & resource cleanup | **CONFIRMED** | 1. `PdfReaderView.tsx:57-90` never calls `pdfDoc.destroy()` on book change/unmount (`G02-13`).<br>2. `readerState.ts:227-415` has no session/request sequence guard on `openBook`, `loadChapter`, or `loadPdfPage` (`G03-05`), and `closeReader()` leaves stale `leftPdfPageData`, `rightPdfPageData`, `currentPdfPage`, `annotations`, `bookmarks`, `searchQuery`, `searchResults` (`G03-04`). |

---

## Baseline Execution Plan
1. **Priority 0 (PDF):** Decouple canvas rendering from text extraction/TextLayer in `PdfPageCanvas.tsx`; verify `pdfjs-dist@6.3.289` TextLayer CSS/viewport scaling & rotation; implement exact positional PDF selection capture & highlight rendering (`start_offset`, `end_offset`, `prefix`, `suffix`) in `PdfReaderView.tsx` + `PdfPageCanvas.tsx`.
2. **Priority 1 (EPUB & Navigation):** Ensure full EPUB typography cascade (`h4-h6`, `li`, `td`, `th`, `span` font-size/line-height); fix `scrollToLocator` to resolve character offsets directly in the DOM via `buildCharMapping` without requiring `mark.luma-search-hit`.
3. **Priority 1 (Settings & Lifecycle):** Persist & restore `ReaderSettings` via `LumaApi.getSetting`/`setSetting` (`reader_settings` key); add session/request sequence guards + full `closeReader` state reset in `readerState.ts` and `pdfDoc.destroy()` cleanup in `PdfReaderView.tsx`.
4. **Validation:** Unit/integration tests + real Tauri/WebView2 desktop runtime verification and evidence capture.
