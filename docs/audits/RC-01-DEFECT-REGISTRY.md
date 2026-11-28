# LUMA RC-01 — Defect Registry

| Defect ID | Severity | Previous Status | Current Status | Root Cause | Fix File Reference | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RC01-PDF-01** | **P0** | OPEN | **FIXED (UNIT/STATIC)** | `getTextContent()` & `TextLayer.render()` coupled into canvas `try/catch` | `apps/desktop/src/features/reader/PdfPageCanvas.tsx` | `tsc`, `eslint`, `vite build` (`UNPROVEN` in WebView2) |
| **RC01-PDF-02** | **P0** | OPEN | **FIXED (STATIC)** | Missing `--total-scale-factor` CSS variable for `pdfjs-dist@6.3.289` | `apps/desktop/src/features/reader/PdfPageCanvas.tsx` | `tsc`, `eslint`, `vite build` (`UNPROVEN` in WebView2) |
| **G03-01** | **P0** | OPEN | **FIXED (UNIT-TESTED)** | PDF highlight passed `undefined` context/range and re-derived by quote string | `apps/desktop/src/features/reader/pdfHighlight.ts`, `PdfReaderView.tsx`, `PdfPageCanvas.tsx` | `rc01Regression.test.ts` (61/61 Vitest pass) |
| **RC01-EPUB-01** | **P1** | PARTIAL | **FIXED (STATIC)** | `.prose-reader` omitted `li`, `td`, `th`, `h4-h6`, and nested `span`/`a` inheritance | `apps/desktop/src/styles/index.css` | `vite build` (`UNPROVEN` in WebView2) |
| **G03-07** | **P1** | OPEN | **FIXED (UNIT-TESTED)** | `scrollToLocator` required rendered `mark.luma-search-hit` | `apps/desktop/src/features/reader/EpubReaderView.tsx` | `rc01Regression.test.ts` |
| **G03-03** | **P1** | OPEN | **FIXED (UNIT-TESTED)** | `readerState.ts` never persisted/loaded `ReaderSettings` via `LumaApi` | `apps/desktop/src/state/readerState.ts` | `rc01Regression.test.ts` |
| **G02-13 / G03-04 / G03-05** | **P1** | OPEN | **FIXED (UNIT-TESTED)** | Missing `PDFDocumentProxy` cleanup, unguarded async loads, stale `closeReader` state | `apps/desktop/src/features/reader/PdfReaderView.tsx`, `apps/desktop/src/state/readerState.ts` | `rc01Regression.test.ts` |
| **G02-12** | **P2** | OPEN | **FIXED (STATIC)** | `setTimeout` in `EpubReaderView.tsx` lacked unmount cleanup | `apps/desktop/src/features/reader/EpubReaderView.tsx` | `eslint`, `tsc` |
