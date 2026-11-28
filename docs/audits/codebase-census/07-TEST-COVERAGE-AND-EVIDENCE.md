# 07 — Test Coverage & Evidence

## Test Inventory
- **Rust Test Files (`crates/**/tests/`):** `29` integration/boundary/performance test files + inline unit & doc tests across all 8 crates.
  - Key suites: `test_runtime_acceptance_matrix.rs` (12 tests), `test_rc02_integrity.rs` (6 tests), `test_rc04_consolidation.rs` (3 tests), `test_backend_services.rs` (7 tests), `test_backend_reliability.rs` (4 tests), `test_architectural_boundaries.rs` (2 tests), `architecture_boundaries.rs` (3 tests), `test_perf_validation.rs` (4 tests).
- **Frontend Vitest Files (`apps/desktop/src/`):** `13` test files, `66` tests total.
  - Key suites: `rc03Accessibility.test.tsx` (5 tests), `rc01Regression.test.ts` (4 tests), `runtimeAcceptanceMatrix.test.ts` (3 tests), `tauri.test.ts` (11 tests), `reader-harness/*` (32 tests across TXT/EPUB/PDF/DOM-range), `sanitizeHtml.test.ts` (3 tests), `ErrorBoundary.test.tsx` (1 test).

## Evidence Quality & Gaps
- **Integration-Tested (`32` capabilities):** Covered by real SQLite + Rust service tests (`luma-storage`, `luma-reader`) or JSDOM + DOM-range harness tests.
- **Unit-Tested Only (`5` capabilities):** `READ-006`, `A11Y-001`, `FMT-007`, `AI-001`, `SYNC-001`.
- **Statically Confirmed Only (`6` capabilities):** `LIB-003`, `LIB-004`, `IMP-003`, `READ-004`, `READ-005`, `ANN-003` (connected in source, not exercised by automated tests).
- **Runtime Limitation:** Live Tauri WebView2 GUI walkthroughs for keyboard/screen-reader and drag-and-drop remain unverified in automated CLI runs.
