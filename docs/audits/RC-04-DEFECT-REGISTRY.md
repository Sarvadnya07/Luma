# LUMA RC-04 — Defect Registry

| Defect ID | Severity | Status | Summary | Fix / Resolution | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **RC04-PLUG-01** | **P0** | **FIXED** | `IntegrationsPluginsView.tsx` displayed fake Readwise `"Running automatically"`, `"421 Reflections"`, Zotero toggle, and fake plugins | Replaced with honest local-first unavailable view | `eslint`, `tsc`, `vite build` |
| **RC04-FMT-01** | **P1** | **FIXED** | `CanonicalDocument::open` routed `DocumentFormat::Cbr` to ZIP-only `CbzDocument::open` and advertised fixed-layout support | Rejected `Cbr` with `UnsupportedFormat` and set `FormatCapabilities` to `false` | `test_rc04_consolidation.rs` |
| **RC04-CSP-01** | **P1** | **FIXED** | Tauri CSP lacked `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` | Hardened CSP in `tauri.conf.json` | `tauri.conf.json` |
| **RC04-EVT-01** | **P1** | **FIXED** | `EventBus` lacked explicit event categories, `try_publish` delivery count, and documented listener isolation | Added `EventCategory`, `try_publish`, `subscriber_count`, and tests | `test_rc04_consolidation.rs` |
| **RC04-ID-01** | **P2** | **FIXED** | `PendingFsOpRepository` used raw `String` for `op_...` IDs | Added `OperationId` newtype in `luma-core` and updated repository | `test_rc04_consolidation.rs` |
| **RC04-ADR-01** | **P2** | **FIXED** | Two ADR directories (`docs/adr/` and `docs/architecture/adrs/`) lacked a unified index | Created canonical `docs/adr/README.md` cross-referencing both | `docs/adr/README.md` |
| **RC04-DEF-01** | **P2** | **DEFERRED** | `luma-ai`, `luma-sync`, RAR/CBR extraction, Readwise/Zotero/OPDS, and Updater | Explicitly classified as `PROTOTYPE` / `INTENTIONALLY_UNAVAILABLE` | `RC-04-FEATURE-CAPABILITY-MATRIX.md` |
