# LUMA RC-02 — Implementation Report

**Date:** 2026-11-29  
**Scope:** Data Integrity, Persistence Reliability & Application Lifecycle Engineering

## 1. Error Propagation & State Rollback (Priority 0)
- **Root Cause:** `NotesWorkspace.tsx` (`handleCreateNote`, `handleDeleteActiveNote`), `StudyFlashcards.tsx` (`handleNext` review, `handleAddCard`), and `ResearchProjectWorkspace.tsx` (`handleDraftChange`, `handleDraftTitleChange`) caught `LumaApi` promise rejections with `console.error(...)` only, leaving optimistic UI mutations in place and hiding persistence failures from the user.
- **Fix:** Added visible, dismissible error banners (`saveError` / `persistError`) across all three workspaces and implemented state rollback on failed create/delete/update mutations in `NotesWorkspace.tsx` and `StudyFlashcards.tsx`.

## 2. Atomic Import & Permanent-Delete Filesystem/DB Consistency (Priority 0)
- **Root Cause (Orphaned Files on Permanent Delete):** `BookService::delete_book_permanently` only deleted the SQLite `books` row, leaving managed book files and covers orphaned on disk.
- **Root Cause (Import Partial State):** `ImportService::import_single_file` committed the staged file to `library_dir` before running separate `book_repo.insert`, `file_repo.insert`, `tag_repo`, and `update_fts_index` calls, risking orphaned files or partial DB records on failure.
- **Fix:**
  - Wired `FileService` into `BookService` (`with_file_service`) in `context.rs`. `BookService::delete_book_permanently` now atomically collects file/cover paths, verifies reference counts (`book_id != ?1`) inside a SQLite transaction, deletes `books_fts` and `books`, and deletes only unreferenced files verified to reside inside `library_dir` / `covers_dir`, surfacing any filesystem deletion failure explicitly.
  - `ImportService::import_single_file` now rolls back `book_repo` and removes `permanent_file_path` if DB persistence or FTS5 indexing fails after staging commit.

## 3. FTS5 Search Reliability & UTF-8 Safety (Priority 1)
- **Root Cause:** `SearchService::search_library` sliced `&query[..MAX_QUERY_LENGTH]` by byte offset (panicking on multi-byte UTF-8), stripped boolean/phrase syntax, and used `with_conn` (writer mutex) instead of `with_read_conn`.
- **Fix:** Added `SearchService::build_safe_fts5_query`: uses character-safe truncation, preserves valid quoted phrases and `AND`/`OR`/`NOT` operators, escapes terms safely for prefix matching, rejects unbalanced quotes or invalid/trailing boolean operators with `LumaError::ValidationError`, and executes on `with_read_conn`.

## 4. Prior Foundation Preserved
- `ARCH-02` / `ARCH3-F02`: Fail-fast `LumaAppContext::try_new` (no silent in-memory fallback), `EventBus` lag-resilient `spawn_event_bridge`, `V5` composite library indexes, and `Database` WAL + `query_only` reader separation.

## 5. Crash-Safe Filesystem Operations, V6 Migration & Startup Reconciliation (RC-02 Completion)
- **Schema V6 (`migrations.rs`):** Added `V6_PENDING_FS_OPERATIONS` creating `pending_fs_operations` with `idx_pending_fs_ops_status` while preserving historical V1–V5 migrations intact.
- **Repository (`repos/pending_fs_op_repo.rs`):** Added `PendingFsOpRepository` (`record_pending`, `mark_completed`, `mark_failed`, `list_unresolved`, `count_by_status`) with `PendingFsOpType` (`Import`, `Delete`) and `PendingFsOpStatus` (`Pending`, `Completed`, `Failed`).
- **Lifecycle Wiring:**
  - `ImportService::import_single_file` records a pending `Import` operation before committing the staged file and marks it `Completed` on DB/FTS5 commit or `Failed` on rollback.
  - `BookService::delete_book_permanently` records a pending `Delete` operation per unreferenced owned file/cover path and marks it `Completed` on removal or `Failed` on OS error.
  - `MaintenanceService::reconcile_pending_operations` runs at startup in `LumaAppContext::try_new`: cleans stale staging files and unreferenced orphaned import targets, retries safe unreferenced owned-file deletions idempotently, and preserves any still-referenced files.

## 6. JobManager Lifecycle Hardening & Shutdown Cleanup
- **State-Transition Guards (`jobs/mod.rs`):** Added `JobStatus::is_terminal()`. `update_progress`, `complete_job`, `fail_job`, and `cancel_job` now reject transitions once a job is in a terminal state (`Completed`, `Failed`, `Cancelled`), and `update_progress` enforces monotonic `completed_units` clamped to `total_units`.
- **Shutdown Cancellation:** Added `JobManager::cancel_all_active` and `JobManager::cancel_all_active_sync`; `LumaAppContext::shutdown` invokes `cancel_all_active_sync` before staging cleanup and WAL checkpoint.

## 7. Diagnostics Extension (`services/diagnostics_service.rs`)
- Extended `DiagnosticsService::run_diagnostics` (now 6 subsystems) to report `FilesystemRecovery` health and `pending_fs_ops_pending` / `pending_fs_ops_failed` metrics, detect `books` vs `books_fts` count mismatches in `Search`, and flag recent failed jobs in `Jobs` without silently mutating or deleting user data.
