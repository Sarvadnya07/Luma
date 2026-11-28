# LUMA RC-04 — Architecture Decisions Summary

Canonical ADR index: [docs/adr/README.md](file:///c:/Users/ASUS/Desktop/01_STUDY_AND_DEVELOPMENT/STUDY/DEVELOPMENT/PROJECTS/Luma/docs/adr/README.md)

| Decision | Status | Summary |
| :--- | :--- | :--- |
| **Canonical ADR Directory (`docs/adr/`)** | Accepted | `docs/adr/` (`ADR-0001`–`ADR-0025`) is the authoritative ADR series. `docs/architecture/adrs/ADR-004` and `ADR-005` are preserved and cross-referenced in `docs/adr/README.md`. |
| **EventBus Post-Commit Broadcast** | Accepted | `EventBus` remains an in-process Tokio `broadcast` notification channel emitted after SQLite commits; SQLite remains the sole source of truth and `spawn_event_bridge` recovers from lag without exiting. |
| **`OperationId` Newtype** | Accepted | `OperationId` (`op_<uuid>`) prevents stringly-typed ID mixing in `PendingFsOpRepository` while preserving existing SQLite key format. |
| **Format Capability Honesty (CBR)** | Accepted | `DocumentFormat::Cbr` is explicitly rejected with `UnsupportedFormat` rather than routing RAR files through the ZIP-only `CbzDocument` parser. |
| **Strict Local-First Feature Surface** | Accepted | Unimplemented network features (Multi-Device Sync, Readwise, Zotero, OPDS, AI/Ollama, Updater) are represented honestly as unavailable rather than mocked. |
