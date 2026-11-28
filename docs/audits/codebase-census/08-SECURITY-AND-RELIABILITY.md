# 08 — Security & Reliability Status

## Security Controls
| Control | Status | Evidence |
| :--- | :--- | :--- |
| **CSP Hardening** | Implemented & Connected | `apps/desktop/src-tauri/tauri.conf.json` (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, no `https:` img wildcard; `style-src 'unsafe-inline'` retained for React layout coordinates) |
| **HTML/EPUB Sanitization** | Implemented & Connected | `crates/luma-security`, `apps/desktop/src/lib/sanitizeHtml.ts` |
| **Path Traversal & Owned File Deletion** | Implemented & Connected | `crates/luma-security`, `BookService::delete_book_permanently`, `MaintenanceService::reconcile_pending_operations` |
| **Zero Unconsented Network Calls** | Implemented & Connected | `SyncDeviceCenter.tsx` and `IntegrationsPluginsView.tsx` perform zero outbound HTTP calls |

## Reliability Controls
| Control | Status | Evidence |
| :--- | :--- | :--- |
| **SQLite WAL & Reader/Writer Separation** | Implemented & Connected | `crates/luma-storage/src/db.rs` (`with_write_conn`, `with_read_conn` `query_only`) |
| **Crash-Safe FS Ops & Startup Reconciliation** | Implemented & Connected | `V6` `pending_fs_operations`, `PendingFsOpRepository`, `LumaAppContext::try_new` -> `reconcile_pending_operations` |
| **JobManager Lifecycle & Shutdown Cancel** | Implemented & Connected | `crates/luma-storage/src/jobs/mod.rs` (`JobStatus::is_terminal`, `cancel_all_active_sync`) |
| **EventBus Post-Commit Broadcast** | Implemented & Connected | `crates/luma-storage/src/events/mod.rs` (`EventCategory`, `try_publish`), `spawn_event_bridge` lag recovery |
| **Frontend Error Boundaries & Rollback** | Implemented & Connected | `ErrorBoundary.tsx`, `NotesWorkspace.tsx`, `StudyFlashcards.tsx`, `ResearchProjectWorkspace.tsx` |
