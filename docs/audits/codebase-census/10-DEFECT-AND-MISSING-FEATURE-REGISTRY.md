# 10 — Defect & Missing Feature Registry

| ID | Priority | Type | Feature | Status | Evidence & Impact | Recommended Action |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CENSUS-01` | **P2** | Incomplete Feature | PDF Cover Extraction (`IMP-005`) | `PARTIAL` / `RUNTIME_PROVEN` | `PdfExtractor::extract` returns `None` when a PDF has no embedded cover XObject, falling back to stylized cover | Add optional first-page PDF raster thumbnail generation if desired |
| `CENSUS-02` | **P2** | Missing Feature | CBR (RAR) Reading (`FMT-007`) | `CONFIG_ONLY` / `UNIT_TESTED` | `CanonicalDocument::open` rejects `.cbr` with `UnsupportedFormat` | Implement RAR extraction or keep explicitly unsupported |
| `CENSUS-03` | **P2** | Missing Feature | Multi-Device Sync (`SYNC-001`) | `CONFIG_ONLY` / `UNIT_TESTED` | `luma-sync` has models only; `SyncDeviceCenter.tsx` shows honest unavailable state | Implement transport/pairing when sync milestone begins |
| `CENSUS-04` | **P2** | Missing Feature | Local AI / Ollama (`AI-001`) | `STUB` / `UNIT_TESTED` | `luma-ai` has config/request structs only; no Ollama client | Implement Ollama HTTP client & consent UI when AI milestone begins |
| `CENSUS-05` | **P2** | Unverified UI | Live Desktop GUI Verification (`LIB-003`, `LIB-004`, `IMP-003`, `READ-004`, `READ-005`, `ANN-003`) | `COMPLETE` / `STATICALLY_CONFIRMED` | Connected in source; not yet covered by automated integration tests or headless WebView2 E2E | Add Vitest/Playwright interaction tests for details drawer, metadata modal, E-Ink, and global annotations |
| `CENSUS-06` | **P3** | Missing Feature | Readwise/Zotero/OPDS/Plugins/Updater (`INT-001`–`003`, `UPD-001`) | `PLANNED` / `UNTESTED` | No backend/plugin implementation; UI is honest | Implement only if prioritized on product roadmap |
