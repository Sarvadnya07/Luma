# LUMA RC-01 — Changelog

- **Added** `apps/desktop/src/features/reader/pdfHighlight.ts` for exact PDF text-layer selection serialization (`serializePdfSelectionToAnchor`) and canonical positional annotation resolution (`resolvePdfAnnotationRawRange`).
- **Updated** `apps/desktop/src/features/reader/PdfPageCanvas.tsx` to decouple PDF canvas rendering from `getTextContent()`/`TextLayer.render()` failures, set `--total-scale-factor` for `pdfjs-dist@6.3.289`, and render exact positional PDF highlights.
- **Updated** `apps/desktop/src/features/reader/PdfReaderView.tsx` to serialize real DOM `Selection` ranges into canonical `DocumentRange` + `prefix`/`suffix` and clean up `loadingTask`/`PDFDocumentProxy` on unmount/book change.
- **Updated** `apps/desktop/src/features/reader/EpubReaderView.tsx` to resolve character-offset locators directly via `buildCharMapping` when search marks are not rendered, and clean up the highlight ring timer on unmount.
- **Updated** `apps/desktop/src/styles/index.css` to scope `.prose-reader` typography inheritance to `li`, `td`, `th`, `h4-h6`, and nested `span`/`a`.
- **Updated** `apps/desktop/src/state/readerState.ts` to persist/load validated `ReaderSettings` via `LumaApi.getSetting`/`setSetting`, guard `openBook`/`loadChapter`/`loadPdfPage` with monotonic sequence counters, and reset reader state on `openBook`/`closeReader`.
- **Added** `apps/desktop/src/lib/__tests__/rc01Regression.test.ts` covering PDF duplicate-phrase disambiguation, settings persistence/clamping, async open-race/close cleanup, and mark-independent EPUB locator mapping.
- **Added** RC-01 audit deliverables under `docs/audits/RC-01-*.md`.
