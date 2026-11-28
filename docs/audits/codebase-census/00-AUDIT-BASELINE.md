# 00 — Audit Baseline

- **Audit Timestamp:** 2026-11-29T01:02:00+05:30
- **Repository Root:** `Luma` (local-first desktop reader)
- **Git Branch:** `main`
- **HEAD Commit:** `6f77c82a5fc8a76828c7fc5615545464ecfc3b72`
- **Working Tree:** Modified & untracked files present from RC-01 through RC-04 engineering phases (all preserved untouched during this read-only census).
- **Tracked Files (`git ls-files`):** `486` (excludes `target/`, `node_modules/`, `apps/desktop/dist/`).

## Toolchain & Runtime Versions
- **Node.js:** `v26.2.0`
- **pnpm:** `11.20.0`
- **Rust (`rustc`):** `1.97.1 (8bab26f4f 2026-07-14)`
- **Cargo:** `1.97.1 (c980f4866 2026-06-30)`

## Workspace Configuration
- **Rust Workspace (`Cargo.toml`):** 9 members (`luma-core`, `luma-anchor`, `luma-reader`, `luma-storage`, `luma-search`, `luma-sync`, `luma-ai`, `luma-security`, `apps/desktop/src-tauri`).
- **Frontend Workspace (`pnpm-workspace.yaml`):** `apps/desktop` (`@luma/desktop`, React `18.3.1`, TypeScript `5.6.0`, Vite `5.4.5`, Vitest `2.1.1`, `pdfjs-dist` `6.3.289`) + 6 workspace packages under `packages/`.
- **Desktop Shell:** Tauri `2.0` (`apps/desktop/src-tauri/tauri.conf.json`, identifier `com.luma.reader`, version `0.1.0`).
- **Exclusions:** `target/`, `node_modules/`, `apps/desktop/dist/`, and test fixtures are excluded from original application capability counts.
