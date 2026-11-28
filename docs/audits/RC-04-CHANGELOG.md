# LUMA RC-04 — Changelog

- **Added** [docs/adr/README.md](file:///c:/Users/ASUS/Desktop/01_STUDY_AND_DEVELOPMENT/STUDY/DEVELOPMENT/PROJECTS/Luma/docs/adr/README.md) consolidating the canonical `ADR-0001`–`ADR-0025` series with historical `docs/architecture/adrs/` records.
- **Added** `OperationId` (`op_<uuid>`) in `crates/luma-core/src/ids.rs` and migrated `PendingFsOpRepository` to use it.
- **Updated** `crates/luma-storage/src/events/mod.rs` with `EventCategory`, `DomainEvent::category()`, `try_publish()`, `subscriber_count()`, and documented delivery semantics.
- **Updated** `apps/desktop/src-tauri/tauri.conf.json` CSP with `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';`.
- **Updated** `crates/luma-reader/src/canonical.rs` and `crates/luma-reader/src/lib.rs` so `DocumentFormat::Cbr` returns `UnsupportedFormat` and reports `false` capabilities instead of routing to `CbzDocument::open`.
- **Updated** `apps/desktop/src/features/plugins/IntegrationsPluginsView.tsx` to remove fabricated Readwise/Zotero/plugin toggles and present an honest local-first unavailable state.
- **Added** `crates/luma-storage/tests/test_rc04_consolidation.rs` and `docs/audits/RC-04-*.md`.
