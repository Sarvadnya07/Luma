# LUMA RC-01 — Implementation Report

**Date:** 2026-11-28  
**Scope:** Reader Correctness, Rendering Integrity & Interaction Reliability

---

## 1. PDF Visual Rendering Independence (Section 5.1)
- **Root Cause:** `apps/desktop/src/features/reader/PdfPageCanvas.tsx` previously called `page.getTextContent()` before `page.render()` and awaited `textLayerTask.render()` inside the same `try/catch` block. Any text-extraction or TextLayer failure transitioned `renderState` to `"error"`, hiding the rendered canvas (`opacity-0`).
- **Fix:** Separated `page.render(...)` from `page.getTextContent()` and `TextLayer.render()`. Once `renderTask.promise` resolves, `renderState` transitions to `"rendered"`. Text extraction and `TextLayer` construction run in an isolated `try/catch` that sets `textLayerFailed = true` and displays a non-intrusive `"Text Layer Unavailable"` badge without blanking the canvas.
- **Files:** `apps/desktop/src/features/reader/PdfPageCanvas.tsx`.

## 2. PDF.js TextLayer API & Coordinate Alignment (Sections 5.2, 5.3)
- **Root Cause:** Installed `pdfjs-dist@6.3.289` `pdf_viewer.css` computes `--total-scale-factor: calc(var(--scale-factor) * var(--user-unit))` and `--text-scale-factor`. `PdfPageCanvas.tsx` only set `--scale-factor`.
- **Fix:** Set both `--scale-factor` and `--total-scale-factor` to `${viewport.scale}` on `.textLayer` alongside `page.getViewport({ scale: finalScale })` (which preserves intrinsic page rotation).
- **Files:** `apps/desktop/src/features/reader/PdfPageCanvas.tsx`.

## 3. Exact PDF Annotation Highlighting (Section 6 / G03-01)
- **Root Cause:** `PdfReaderView.tsx` called `createHighlight(colorHex, selectedText, undefined, undefined, note, selectedPageNum)` without positional offsets or context, and `PdfPageCanvas.tsx` re-derived highlights via `findBestMatch(normalizedText, normQuote, null, null)`, always matching the first occurrence on a page.
- **Fix:** Extracted `apps/desktop/src/features/reader/pdfHighlight.ts`:
  - `serializePdfSelectionToAnchor(layer, range, pageNum)` resolves the real DOM `Range` against `buildPdfTextLayerMap(layer)` to capture exact `start_char_offset`, `end_char_offset` in `DocumentRange`, 40-char `prefix`/`suffix`, and normalized page bounding rects.
  - `resolvePdfAnnotationRawRange(map, ann)` checks exact canonical `[start_char_offset, end_char_offset)` first (verifying normalized text equality), falling back to `findBestMatch` with `prefix`/`suffix` and then `normalized_rects` only when positional offsets are unavailable.
- **Files:** `apps/desktop/src/features/reader/pdfHighlight.ts`, `apps/desktop/src/features/reader/PdfReaderView.tsx`, `apps/desktop/src/features/reader/PdfPageCanvas.tsx`.

## 4. EPUB Typography Consistency (Section 8)
- **Root Cause:** `.prose-reader` in `apps/desktop/src/styles/index.css` enforced `font-size` and `line-height` on `p`, `div`, `blockquote`, `h1-h3`, but not `li`, `td`, `th`, `h4-h6`, or inline `span`/`a` inside paragraphs/lists.
- **Fix:** Scoped `.prose-reader` rules to `li`, `td`, `th`, `h4-h6`, and `p span/a`, `li span/a` without using `* { ... !important }` and without weakening `sanitizeHtml`.
- **Files:** `apps/desktop/src/styles/index.css`.

## 5. Search & Locator Navigation (Section 9 / G03-07)
- **Root Cause:** `EpubReaderView.tsx` `scrollToLocator` resolved character offsets (`epubcfi`, `offset:`) only against rendered `mark.luma-search-hit[data-char-offset]` elements, silently no-oping when search marks were absent. Also stored the 2-second highlight ring timer in a ref and cleared it on unmount (`G02-12`).
- **Fix:** Added a DOM fallback using `buildCharMapping(contentRef.current)` to map `targetOffset` directly to `mapping.rawToNode[clamped].node.parentElement` when no search marks are rendered.
- **Files:** `apps/desktop/src/features/reader/EpubReaderView.tsx`.

## 6. Reader Settings Persistence (Section 10 / G03-03)
- **Root Cause:** `readerState.ts` only persisted `luma_theme` in `localStorage`; typography settings (`fontSize`, `fontFamily`, `lineHeight`, `marginHorizontal`, `theme`) were never saved to or loaded from `LumaApi` settings.
- **Fix:** Added `loadSettings()` and updated `updateSettings()` in `apps/desktop/src/state/readerState.ts` to persist `reader_settings` via `api.setSetting` / `api.getSetting` with deterministic clamping/validation (`normalizeReaderSettings`) and visible error reporting on persistence failure.
- **Files:** `apps/desktop/src/state/readerState.ts`.

## 7. Async Reader Lifecycle & Resource Cleanup (Section 11 / G02-13, G03-04, G03-05)
- **Root Cause:** `PdfReaderView.tsx` never destroyed/cleaned up `loadingTask` or `PDFDocumentProxy` on book change/unmount; `readerState.ts` had no sequence guards on `openBook`/`loadChapter`/`loadPdfPage` and `closeReader()` left stale `leftPdfPageData`, `rightPdfPageData`, `annotations`, `bookmarks`, `searchQuery`, and `searchResults`.
- **Fix:** Added `loadingTask.destroy()` + `activeDoc.cleanup()` cleanup in `PdfReaderView.tsx`, monotonic sequence guards (`openSessionSeq`, `chapterLoadSeq`, `pdfLoadSeq`) in `readerState.ts`, and full state reset on `openBook` start and `closeReader`.
- **Files:** `apps/desktop/src/features/reader/PdfReaderView.tsx`, `apps/desktop/src/state/readerState.ts`.
