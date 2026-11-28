# Luma Architecture Decision Records (Canonical Index)

`docs/adr/` is the canonical ADR directory for Luma.

## Primary Series (`ADR-0001` – `ADR-0025`)
- `ADR-0001` – `ADR-0005`: Product architecture, monorepo structure, Rust core boundary, React/TypeScript frontend, Tauri desktop shell.
- `ADR-0006` – `ADR-0010`: SQLite persistence strategy, EPUB/PDF rendering strategies, annotation architecture, WASM boundary.
- `ADR-0011` – `ADR-0015`: Book vs BookFile separation, ingestion & duplicate strategy, cover extraction, trash model, reader document session.
- `ADR-0016` – `ADR-0020`: EPUB spine navigation, PDF text-layer model, contextual annotations, TypeScript-first frontend, Rust system core.
- `ADR-0021` – `ADR-0025`: Typed Tauri IPC, dependency policy, DB concurrency & reader/writer separation, modular application boundaries, durability & command boundary enforcement.

## Preserved Historical Series (`docs/architecture/adrs/`)
Historical records in `docs/architecture/adrs/` are preserved for audit traceability and linked below:
- `docs/architecture/adrs/ADR-004-application-services-and-tauri-adapters.md` — Historical boundary record; consolidated into `ADR-0024` and `ADR-0025`.
- `docs/architecture/adrs/ADR-005-typed-domain-event-bus-and-jobs.md` — Historical EventBus and JobManager record; active implementation hardened in `crates/luma-storage/src/events/mod.rs` and `crates/luma-storage/src/jobs/mod.rs`.
