# 11 — Final Codebase Census

## Executive Answers
1. **Unique user-facing capabilities:** `48`
2. **Fully implemented (`COMPLETE`):** `40` (`83.3%`)
3. **Genuinely verified operational:** `32` (`66.7%`)
4. **Partially implemented (`PARTIAL`):** `1` (`2.1%` — `IMP-005` PDF cover extraction fallback)
5. **Broken (`BROKEN`):** `0` (`0.0%`)
6. **Stubs (`STUB`):** `1` (`2.1%` — `AI-001` `luma-ai`)
7. **Mock-only (`MOCK`):** `0` (`0.0%` — `MockDataStore` is browser-dev fallback only)
8. **Configuration-only (`CONFIG_ONLY`):** `2` (`4.2%` — `FMT-007` CBR, `SYNC-001` `luma-sync`)
9. **Dead or disconnected (`DEAD`):** `0` (`0.0%`)
10. **Planned (`PLANNED`):** `4` (`8.3%` — `INT-001`, `INT-002`, `INT-003`, `UPD-001`)
11. **Implemented but unverified (`COMPLETE` + `STATICALLY_CONFIRMED`):** `6` (`12.5%`), plus `2` automated unit-tested (`4.2%`)
12. **Technical artifacts:** `8` Rust crates (+ `1` Tauri binary crate), `109` crate `.rs` files, `14` services, `16` repositories, `88` Tauri commands, `20` `DomainEvent` variants, `28` SQLite tables (`27` + `books_fts`), `6` migrations, `6` frontend packages, `37` `.tsx` UI files, `96` `LumaApiClient` async methods, `29` Rust test files, `13` Vitest files (`66` tests).
13. **Five strongest functional areas:** Library management, EPUB/PDF/TXT/MD/HTML/CBZ reading, Contextual annotations & bookmarks, Knowledge/Study/Research workspaces, Backup/Restore/Diagnostics/FS-Recovery.
14. **Five weakest / unimplemented areas:** Multi-device sync (`luma-sync`), Local AI/Ollama (`luma-ai`), External integrations (Readwise/Zotero/OPDS/Plugins), CBR (RAR) archive reading, Auto-updater.
15. **Top defects/gaps:** `CENSUS-01` (PDF cover fallback when no embedded image), `CENSUS-02` (CBR RAR unimplemented), `CENSUS-03` (Sync unimplemented), `CENSUS-04` (AI/Ollama unimplemented), `CENSUS-05` (6 implemented UI workflows lack automated tests), `CENSUS-06` (Planned integrations/updater).
16. **Needed for full product completeness:** Automated tests for the 6 statically confirmed UI workflows, optional PDF page-1 cover rasterization, and explicit roadmap completion (or permanent exclusion) of Sync, AI, CBR, Integrations, and Updater.

## Primary Capability Summary
| Implementation Category | Count | Percentage |
|---|---:|---:|
| Complete | 40 | 83.3% |
| Partial | 1 | 2.1% |
| Broken | 0 | 0.0% |
| Stub | 1 | 2.1% |
| Mock-only | 0 | 0.0% |
| Configuration-only | 2 | 4.2% |
| Dead/disconnected | 0 | 0.0% |
| Planned/documentation-only | 4 | 8.3% |
| Unknown | 0 | 0.0% |
| **Total unique capabilities** | **48** | **100.0%** |

## Operational Status Summary
| Operational Category | Count | Percentage |
|---|---:|---:|
| Verified operational | 32 | 66.7% |
| Automated-only | 2 | 4.2% |
| Implemented, unverified | 6 | 12.5% |
| Partially operational | 1 | 2.1% |
| Nonfunctional | 3 | 6.3% |
| Planned | 4 | 8.3% |
| Unknown | 0 | 0.0% |
| **Total unique capabilities** | **48** | **100.0%** |

## Overall Codebase Assessment
**`FUNCTIONAL_BUT_INCOMPLETE`** — Luma's core local-first reading, library, search, annotation, knowledge, backup, and recovery workflows are genuinely implemented end-to-end and backed by SQLite and automated tests (`40/48` complete, `32/48` integration-verified), while sync, AI, CBR, third-party integrations, and auto-update remain unimplemented stubs/planned capabilities.
