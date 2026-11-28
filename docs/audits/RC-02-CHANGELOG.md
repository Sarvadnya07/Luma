# LUMA RC-02 — Changelog

- **Updated** `crates/luma-storage/src/services/book_service.rs` and `apps/desktop/src-tauri/src/context.rs` so `delete_book_permanently` atomically checks reference counts, deletes DB/FTS5 rows, and removes unreferenced managed files/covers on disk.
- **Updated** `crates/luma-storage/src/services/import_service.rs` to roll back committed library files and partial book rows if DB/FTS5 persistence fails during `import_single_file`.
- **Updated** `crates/luma-storage/src/services/search_service.rs` with `build_safe_fts5_query` (UTF-8 safe truncation, quoted phrase & boolean operator support, `ValidationError` on invalid syntax, `with_read_conn` execution).
- **Updated** `apps/desktop/src/features/workspace/NotesWorkspace.tsx`, `StudyFlashcards.tsx`, and `ResearchProjectWorkspace.tsx` to surface persistence errors visibly and roll back failed optimistic mutations.
- **Added** V6 `pending_fs_operations` migration in `crates/luma-storage/src/migrations.rs` and `crates/luma-storage/src/repos/pending_fs_op_repo.rs`.
- **Updated** `crates/luma-storage/src/services/import_service.rs`, `book_service.rs`, `maintenance_service.rs`, and `apps/desktop/src-tauri/src/context.rs` for durable FS operation tracking and startup reconciliation.
- **Updated** `crates/luma-storage/src/jobs/mod.rs` and `apps/desktop/src-tauri/src/context.rs` with terminal state guards, monotonic progress clamping, and shutdown job cancellation.
- **Updated** `crates/luma-storage/src/services/diagnostics_service.rs` and `crates/luma-storage/tests/test_backend_services.rs` to report `FilesystemRecovery`, FTS5 index consistency, and recent failed jobs.
- **Added** `crates/luma-storage/tests/test_rc02_integrity.rs` (6 integration/lifecycle/migration tests) and `docs/audits/RC-02-*.md`.
