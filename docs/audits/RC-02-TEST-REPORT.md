# LUMA RC-02 — Test Report

**Date:** 2026-11-29

| Suite | Command | Exit Code | Result |
| :--- | :--- | :--- | :--- |
| **RC-02 Integrity Tests** | `cargo test -p luma-storage --test test_rc02_integrity` | `0` | 6/6 passed (permanent-delete cleanup + shared preservation, FTS5 validation/UTF-8, pending FS op reconciliation + idempotency, JobManager guards + shutdown cancel, fresh V6 + V4->V6 upgrade migration, Diagnostics reporting) |
| **Rust Workspace Tests** | `cargo test --workspace` | `0` | All unit, integration, boundary, performance, and doc tests passed |
| **Rust Format** | `cargo fmt --check` | `0` | Passed |
| **Rust Clippy** | `cargo clippy --workspace --all-targets --all-features -- -D warnings` | `0` | 0 warnings |
| **ESLint** | `.\node_modules\.bin\eslint.cmd .` | `0` | 0 errors, 0 warnings |
| **TypeScript** | `tsc --noEmit` (all 7 projects) | `0` | 0 errors |
| **Vitest** | `.\node_modules\.bin\vitest.cmd run` (`apps/desktop`) | `0` | 12 files / 61 tests passed |
| **Vite Build** | `.\node_modules\.bin\vite.cmd build` (`apps/desktop`) | `0` | Built cleanly |
