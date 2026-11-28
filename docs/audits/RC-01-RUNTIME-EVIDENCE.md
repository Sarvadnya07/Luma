# LUMA RC-01 — Runtime Evidence & Verification Status

**Date:** 2026-11-28  
**Commit Baseline:** `6f77c82a5fc8a76828c7fc5615545464ecfc3b72` + RC-01 working-tree changes.

---

## Runtime Scenario Matrix

| # | Scenario | Status | Evidence Classification | Notes / Reproduction Steps |
| :--- | :--- | :--- | :--- | :--- |
| 1 | PDF page canvas rendering | **UNPROVEN** | `IMPLEMENTED` / `UNPROVEN` | Run `pnpm --filter @luma/desktop exec tauri dev`, open a PDF, verify visual canvas renders. |
| 2 | PDF text-layer alignment | **UNPROVEN** | `IMPLEMENTED` / `UNPROVEN` | Zoom 75%–150% in `PdfReaderView` and drag-select text over visible glyphs. |
| 3 | Real pointer selection (PDF) | **UNPROVEN** | `IMPLEMENTED` / `UNPROVEN` | Drag-select across multiple spans in WebView2 and verify toolbar placement. |
| 4 | Exact PDF annotation highlight (duplicate phrases) | **UNPROVEN** (runtime) / **PASS** (JSDOM unit) | `UNIT-TESTED` / `UNPROVEN` | Unit-proven in `rc01Regression.test.ts`; verify interactively on a PDF page with repeated phrases. |
| 5 | Multi-line PDF highlight | **UNPROVEN** | `IMPLEMENTED` / `UNPROVEN` | Drag-select across 2+ lines in a PDF and verify multi-rect highlight overlay. |
| 6 | EPUB selection spanning inline markup | **PASS** (harness) / **UNPROVEN** (WebView2) | `UNIT-TESTED` | Proven in `epub-highlight-dom-range.test.ts` & `epub-selection-evidence.test.ts`. |
| 7 | EPUB annotation persistence after reopen | **PASS** (Rust integration) / **UNPROVEN** (WebView2) | `INTEGRATION-TESTED` | Proven in `test_runtime_acceptance_matrix.rs`; verify in desktop UI. |
| 8 | Typography persistence after restart | **PASS** (store unit) / **UNPROVEN** (WebView2) | `UNIT-TESTED` | Proven in `rc01Regression.test.ts`; change settings in desktop UI, restart app, verify restoration. |
| 9 | Search navigation to exact match | **PASS** (char-mapping unit) / **UNPROVEN** (WebView2) | `UNIT-TESTED` | Proven in `rc01Regression.test.ts`; jump to search/bookmark locator without active search marks. |
| 10 | Open/close race and cleanup behavior | **PASS** (store unit) / **UNPROVEN** (WebView2) | `UNIT-TESTED` | Proven in `rc01Regression.test.ts`; rapidly switch books A→B and close mid-load in desktop UI. |
