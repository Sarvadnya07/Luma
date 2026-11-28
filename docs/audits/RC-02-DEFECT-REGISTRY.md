# LUMA RC-02 — Defect Registry

| Defect ID | Severity | Status | Root Cause | Fix Reference | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **G02-01 / RC02-ERR-01** | **P0** | **FIXED** | Swallowed `.catch(console.error)` + unrolled-back optimistic state in Notes, Flashcards, Research | `NotesWorkspace.tsx`, `StudyFlashcards.tsx`, `ResearchProjectWorkspace.tsx` | `tsc`, `eslint`, `vite build` |
| **RC02-FS-01** | **P0** | **FIXED** | `BookService::delete_book_permanently` never removed unreferenced managed files/covers | `book_service.rs`, `context.rs` | `test_rc02_integrity.rs` |
| **RC02-TX-01** | **P0** | **FIXED** | `ImportService::import_single_file` left committed file / partial book row on DB error | `import_service.rs` | `cargo test --workspace` |
| **RC02-FTS-01** | **P1** | **FIXED** | UTF-8 byte-slice panic & stripped FTS5 syntax in `SearchService` | `search_service.rs` | `test_rc02_integrity.rs` |
| **RC02-FS-02** | **P0** | **FIXED** | No durable tracking or startup recovery for interrupted import/delete FS operations | `migrations.rs` (V6), `pending_fs_op_repo.rs`, `maintenance_service.rs`, `context.rs` | `test_rc02_integrity.rs` |
| **RC02-JOB-01** | **P1** | **FIXED** | `JobManager` allowed terminal jobs (`Cancelled`/`Completed`/`Failed`) to be overwritten and lacked shutdown cancellation | `jobs/mod.rs`, `context.rs` | `test_rc02_integrity.rs` |
| **RC02-DIAG-01** | **P1** | **FIXED** | `DiagnosticsService` did not report incomplete FS ops, failed jobs, or `books` vs `books_fts` drift | `diagnostics_service.rs`, `test_backend_services.rs` | `test_rc02_integrity.rs`, `cargo test --workspace` |
| **G02-06** | **P2** | **DEFERRED** | V2/V3 schema history in `migrations.rs` | Preserved for backward migration compatibility | `cargo test --workspace` |
