# GATE 01–04 REQUIREMENT TRACEABILITY

Commit `8891864` · 2026-09-19. Status per §63: PASS / FAIL / PARTIAL / UNPROVEN / BLOCKED.

| Requirement | Implementation | Owner | Auto test | Runtime test | Visual | Persistence | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| Import EPUB | `extractors/epub.rs` | reader | ✅ | ✅ (cargo green) | UNPROVEN | ✅ | PASS | corrupt-file E2E missing |
| Import PDF | `extractors/pdf` | reader | ✅ | ✅ | UNPROVEN | ✅ | PASS | — |
| Import TXT/MD/HTML | text/markdown/html_doc | reader | ✅ | ✅ | UNPROVEN | ✅ | PASS | — |
| Import CBZ | `cbz_doc.rs` | reader | ✅ | ✅ | UNPROVEN | ✅ | PARTIAL | CBR dead (G01-11) |
| Library list/filter/sort | `LibraryService` | storage | ✅ | ✅ | UNPROVEN | ✅ | PASS | — |
| Open book (all formats) | `open_reader_document` | reader | ✅ | ✅ | UNPROVEN | — | PASS | — |
| EPUB chapter nav/TOC | `epub_doc.rs` | reader | ✅ | ✅ | UNPROVEN | — | PASS | — |
| EPUB selection→canonical range | `highlightEngine.ts:343` | reader-ui | ✅ (range) | ✅ | UNPROVEN | ✅ | PASS | — |
| EPUB highlight persist/reopen | annotations repo | storage | ✅ | ✅ | UNPROVEN | ✅ | PASS | — |
| PDF selection | text layer | reader-ui | WEAK | UNPROVEN | UNPROVEN | — | PARTIAL | — |
| **PDF highlight anchor** | quote re-derivation | reader-ui | WEAK | UNPROVEN | UNPROVEN | PARTIAL | **FAIL** | G03-01 |
| PDF scanned (no text) still renders | canvas render | reader-ui | ✅ | ✅ | UNPROVEN | — | PASS | — |
| Search FTS | `luma-search` FTS5 | search | ✅ | ✅ | — | — | PASS | — |
| **Search/locator jump sub-chapter** | `scrollToLocator` | reader-ui | WEAK | UNPROVEN | UNPROVEN | — | **FAIL** | G03-07 |
| Reading progress persist | progress repo | storage | ✅ | ✅ | — | ✅ (matrix 7) | PASS | restart-spanning test missing (G03-08) |
| **Typography settings persist** | settings state | reader-ui | WEAK | UNPROVEN | UNPROVEN | **FAIL** | **FAIL** | G03-03 |
| Annotations CRUD | annotation repo | storage | ✅ | ✅ | UNPROVEN | ✅ | PASS (EPUB) / PARTIAL (PDF) | G03-01 |
| Notes/Flashcards/Research | repos | storage | ✅ | ✅ | — | ✅ | PASS | — |
| Delete/restore/trash | library service | storage | ✅ | ✅ | — | ✅ | PASS | UI round-trip untested |
| Backup/restore | backup service | storage | ✅ | ✅ | — | ✅ | PASS | per-item failures ignored (accepted) |
| Settings persistence (non-reader) | settings repo | storage | ✅ | ✅ | — | ✅ | PASS | — |
| Empty/error states | library views | frontend | ✅ | ✅ | UNPROVEN | — | PASS | — |
| Sanitization (XSS) | `luma-security` ammonia | security | ✅ | ✅ | — | — | PASS | dead regex API (G02-09) |
| Path traversal guard | `sanitize_relative_path` | security | ✅ | ✅ | — | — | PASS | — |
| Zip-bomb guard | `verify_archive_safety` | security | ✅ | ✅ | — | — | PASS | — |
| **Dialog a11y (focus/Escape)** | modals | frontend | none | UNPROVEN | UNPROVEN | — | **FAIL** | G04-01/02/03 |
| Resize/reflow | reader | reader-ui | WEAK | UNPROVEN | UNPROVEN | — | UNPROVEN | no browser run |
| Concurrency (open A→B) | reader state | reader-ui | none | UNPROVEN | — | — | **FAIL (unhandled)** | G03-05 |
| CBR support | detector/canonical | reader | — | — | — | — | **FAIL (advertised, dead)** | G01-11 |
| Sync | luma-sync | sync | — | — | — | — | UNPROVEN (stub) | G01-09 |
| AI | luma-ai | ai | — | — | — | — | UNPROVEN (stub) | G01-09 |

**Totals**: requirements audited 31 · PASS 17 · FAIL 6 · PARTIAL 3 · UNPROVEN 4 · BLOCKED 0
