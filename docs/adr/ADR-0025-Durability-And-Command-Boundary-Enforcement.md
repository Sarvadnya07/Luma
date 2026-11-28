# ADR-0025: Fail-Fast Durability & Full Command-Boundary Enforcement

## Context

ARCH-01 identified two high-impact architectural gaps in the desktop shell (`apps/desktop/src-tauri`):

1. `LumaAppContext::new` silently fell back to `Database::open_in_memory()` when opening the on-disk SQLite database failed, and `main.rs` defaulted `data_dir` to `std::env::current_dir().join("data")` instead of the OS application data directory.
2. While `ADR-0024` migrated `commands/collection.rs` behind `CollectionService`, `commands/books.rs`, `commands/knowledge.rs`, and `commands/progress.rs` still constructed `Repository::new(ctx.db.clone())` directly (20+ call sites), and `test_architectural_boundaries.rs` only policed `collection.rs`.
3. `tauri.conf.json` configured `"csp": "default-src 'self' 'unsafe-inline'; img-src 'self' data: asset: https:;"`, diverging from `THREAT-MODEL.md`.

## Problem

- A silent in-memory database fallback risks total, unannounced data loss if disk permissions, locks, or path issues prevent opening `luma.db`.
- Direct repository construction in Tauri commands leaks storage details into the IPC edge and bypasses service-level orchestration.
- Broad CSP directives weaken WebView defense-in-depth against untrusted document content.

## Decision

1. **Fail-Fast Durability (`LumaAppContext::try_new`):** Remove the silent `Database::open_in_memory()` fallback in `context.rs` and resolve the default `data_dir` via Tauri's `app.path().app_data_dir()` (preserving `LUMA_DATA_DIR` override) in `main.rs`.
2. **Full Command-Boundary Migration & Fitness Guard:**
   - Add `KnowledgeService` in `luma-storage`, extend `ReadingProgressService` with session/analytics methods, and add `BookService::attach_cover`.
   - Route all commands in `commands/books.rs`, `commands/knowledge.rs`, and `commands/progress.rs` through application services.
   - Expand `crates/luma-core/tests/test_architectural_boundaries.rs` to forbid `Repository::new(` across all `apps/desktop/src-tauri/src/commands/*.rs` files.
3. **Transport & CSP Enforcement:**
   - Restrict `@tauri-apps/*` imports to `apps/desktop/src/lib/tauri.ts` via ESLint `no-restricted-imports`.
   - Tighten `tauri.conf.json` CSP to `"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: asset: blob:;"`.

## Alternatives Considered

- **Keep in-memory fallback with a warning toast:** Rejected. Operating on an ephemeral database in a local-first reader creates unacceptable data-loss risk; failing fast on startup is safer and more diagnosable.
- **Extract `luma-app` crate immediately:** Deferred. Moving 14 services out of `luma-storage` into a separate crate touches many imports without immediate scaling or ownership friction; enforcing the command-to-service boundary first achieves clean separation with minimal churn.

## Consequences

### Benefits

- Eliminates silent data-loss risk from ephemeral in-memory DB fallback or `cwd`-dependent storage paths.
- Enforces uniform service-layer delegation across all Tauri command modules in CI.
- Enforces frontend `@tauri-apps/*` transport isolation via ESLint and tightens WebView CSP.

### Costs

- Startup fails explicitly if the OS app-data directory or `luma.db` cannot be opened/created.
- All new Tauri command families must expose methods on an application service rather than instantiating repositories directly.

## Status

Accepted and implemented.
