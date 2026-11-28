# LUMA RC-01 — Test Report

**Date:** 2026-11-28

| Gate / Suite | Command | Exit Code | Result & Scope | Evidence Classification |
| :--- | :--- | :--- | :--- | :--- |
| **Rust Format** | `cargo fmt --check` | `0` | All workspace Rust files formatted | `BACKEND-MEASURED` |
| **Rust Clippy** | `cargo clippy --workspace --all-targets --all-features -- -D warnings` | `0` | 0 warnings, 0 errors across all 9 members | `BACKEND-MEASURED` |
| **Rust Workspace Tests** | `cargo test --workspace` (plus standalone `cargo test -p luma-storage --test test_perf_validation`) | `0` | All unit, integration, architectural boundary, concurrency, and perf tests pass | `INTEGRATION-TESTED` |
| **ESLint** | `.\node_modules\.bin\eslint.cmd .` | `0` | 0 errors, 0 warnings across monorepo | `FRONTEND-MEASURED` |
| **TypeScript** | `tsc -p <pkg>/tsconfig.json --noEmit` (all 7 TS projects) | `0` | 0 type errors across `packages/*` and `apps/desktop` | `FRONTEND-MEASURED` |
| **Vitest Suite** | `.\node_modules\.bin\vitest.cmd run` (`apps/desktop`) | `0` | **12 test files passed, 61 tests passed** (including 4 new tests in `rc01Regression.test.ts`) | `UNIT-TESTED` |
| **Vite Production Build** | `.\node_modules\.bin\vite.cmd build` (`apps/desktop`) | `0` | Production bundle built cleanly (`dist/`) | `FRONTEND-MEASURED` |
| **Tauri/WebView2 Desktop Runtime** | Not executed in headless shell | N/A | Interactive desktop scenarios not run in this session | `UNPROVEN` |
