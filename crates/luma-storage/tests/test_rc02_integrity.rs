use luma_core::error::LumaError;
use luma_core::ids::DeviceId;
use luma_core::models::book::{Book, BookFile, DocumentFormat};
use luma_storage::cache::CacheManager;
use luma_storage::db::Database;
use luma_storage::events::EventBus;
use luma_storage::files::FileService;
use luma_storage::repos::{BookFileRepository, BookRepository};
use luma_storage::services::{BookService, SearchService};
use std::fs;
use tempfile::tempdir;

#[tokio::test]
async fn test_delete_book_permanently_removes_unreferenced_managed_files_and_keeps_shared() {
    let dir = tempdir().expect("tempdir");
    let db = Database::open(dir.path().join("luma.db")).expect("db");
    let file_service = FileService::new(dir.path());
    fs::create_dir_all(file_service.library_dir()).expect("ensure library dir");

    let bus = EventBus::default();
    let cache = CacheManager::new();
    let book_service =
        BookService::new(db.clone(), bus, cache).with_file_service(file_service.clone());

    let dev = DeviceId::new();
    let book1 = Book::new("Owned Book", dev);
    let book2 = Book::new("Shared File Book", dev);

    let owned_path = file_service.library_dir().join("owned.epub");
    let shared_path = file_service.library_dir().join("shared.epub");
    fs::write(&owned_path, b"owned-epub-bytes").expect("write owned");
    fs::write(&shared_path, b"shared-epub-bytes").expect("write shared");

    let book_repo = BookRepository::new(db.clone());
    let file_repo = BookFileRepository::new(db.clone());
    book_repo.insert(&book1).expect("insert book1");
    book_repo.insert(&book2).expect("insert book2");

    let bf1 = BookFile::new(
        book1.id,
        "owned.epub",
        owned_path.to_string_lossy(),
        DocumentFormat::Epub,
        16,
        "hash1",
    );
    let bf1_shared = BookFile::new(
        book1.id,
        "shared.epub",
        shared_path.to_string_lossy(),
        DocumentFormat::Epub,
        17,
        "hash2",
    );
    let bf2_shared = BookFile::new(
        book2.id,
        "shared.epub",
        shared_path.to_string_lossy(),
        DocumentFormat::Epub,
        17,
        "hash2",
    );
    file_repo.insert(&bf1).expect("insert bf1");
    file_repo.insert(&bf1_shared).expect("insert bf1_shared");
    file_repo.insert(&bf2_shared).expect("insert bf2_shared");

    book_service
        .delete_book_permanently(&book1.id)
        .await
        .expect("delete book1");

    assert!(
        !owned_path.exists(),
        "Unreferenced owned file must be deleted"
    );
    assert!(
        shared_path.exists(),
        "Shared file referenced by book2 must be preserved"
    );
    assert!(book_repo.get_by_id(&book1.id).expect("q1").is_none());
    assert!(book_repo.get_by_id(&book2.id).expect("q2").is_some());
}

#[tokio::test]
async fn test_fts5_search_validation_and_utf8_safety() {
    let db = Database::open_in_memory().expect("db");
    let search = SearchService::new(db, EventBus::default(), CacheManager::new());

    // 1. Unbalanced quotes return ValidationError (not silently skipped)
    let err = search
        .search_library("\"unclosed phrase", None, 10)
        .await
        .unwrap_err();
    assert!(matches!(err, LumaError::ValidationError(_)));

    // 2. Trailing boolean operator returns ValidationError
    let err2 = search
        .search_library("rust AND", None, 10)
        .await
        .unwrap_err();
    assert!(matches!(err2, LumaError::ValidationError(_)));

    // 3. Multi-byte UTF-8 > 256 bytes does not panic
    let long_utf8 = "é".repeat(300);
    let res = search
        .search_library(&long_utf8, None, 10)
        .await
        .expect("utf8 query must not panic");
    assert_eq!(res.total_count, 0);

    // 4. Valid boolean, apostrophe, and quoted phrase queries succeed
    let ok_res = search
        .search_library("\"O'Reilly\" AND rust", None, 10)
        .await
        .expect("valid FTS5 boolean/phrase query must succeed");
    assert_eq!(ok_res.total_count, 0);
}

#[tokio::test]
async fn test_pending_fs_operations_reconciliation_and_idempotency() {
    let dir = tempdir().expect("tempdir");
    let db = Database::open(dir.path().join("luma.db")).expect("db");
    let file_service = FileService::new(dir.path());
    fs::create_dir_all(file_service.library_dir()).expect("library dir");
    fs::create_dir_all(file_service.staging_dir()).expect("staging dir");

    let bus = EventBus::default();
    let cache = CacheManager::new();
    let search = SearchService::new(db.clone(), bus.clone(), cache.clone());
    let maintenance = luma_storage::services::MaintenanceService::new(
        db.clone(),
        file_service.clone(),
        search,
        cache,
        bus,
    );

    let pending_repo = luma_storage::repos::PendingFsOpRepository::new(db.clone());

    // Simulate interrupted import: stale staging file + orphaned library file
    let stale_staging = file_service.staging_dir().join("stale_import.epub");
    let orphan_import = file_service.library_dir().join("orphan_import.epub");
    fs::write(&stale_staging, b"staging").expect("write staging");
    fs::write(&orphan_import, b"orphan").expect("write orphan");
    pending_repo
        .record_pending(
            luma_storage::repos::PendingFsOpType::Import,
            "book_interrupted",
            Some(&stale_staging.to_string_lossy()),
            Some(&orphan_import.to_string_lossy()),
        )
        .expect("record import op");

    // Simulate interrupted delete: unreferenced target file
    let unref_delete = file_service.library_dir().join("unref_delete.epub");
    fs::write(&unref_delete, b"delete-me").expect("write unref_delete");
    pending_repo
        .record_pending(
            luma_storage::repos::PendingFsOpType::Delete,
            "book_deleted",
            None,
            Some(&unref_delete.to_string_lossy()),
        )
        .expect("record delete op");

    // Simulate delete op whose target is still referenced by another book_file (must NOT delete)
    let dev = DeviceId::new();
    let kept_book = Book::new("Kept Book", dev);
    BookRepository::new(db.clone())
        .insert(&kept_book)
        .expect("insert kept_book");
    let kept_path = file_service.library_dir().join("kept_shared.epub");
    fs::write(&kept_path, b"keep-me").expect("write kept_path");
    let bf = BookFile::new(
        kept_book.id,
        "kept_shared.epub",
        kept_path.to_string_lossy(),
        DocumentFormat::Epub,
        7,
        "hash_kept",
    );
    BookFileRepository::new(db.clone())
        .insert(&bf)
        .expect("insert bf");
    pending_repo
        .record_pending(
            luma_storage::repos::PendingFsOpType::Delete,
            "book_other",
            None,
            Some(&kept_path.to_string_lossy()),
        )
        .expect("record shared delete op");

    let res = maintenance
        .reconcile_pending_operations()
        .expect("reconcile");
    assert_eq!(res.items_processed, 3);
    assert!(
        !stale_staging.exists(),
        "Stale staging file must be removed"
    );
    assert!(
        !orphan_import.exists(),
        "Orphaned import target must be removed"
    );
    assert!(
        !unref_delete.exists(),
        "Unreferenced delete target must be removed"
    );
    assert!(kept_path.exists(), "Referenced file must NOT be deleted");
    assert!(pending_repo.list_unresolved().expect("list").is_empty());

    // Idempotent second run
    let res2 = maintenance
        .reconcile_pending_operations()
        .expect("reconcile 2");
    assert_eq!(res2.items_processed, 0);
}

#[tokio::test]
async fn test_job_manager_lifecycle_guards_and_shutdown_cancellation() {
    let db = Database::open_in_memory().expect("db");
    let bus = EventBus::default();
    let jm = luma_storage::jobs::JobManager::new(luma_storage::repos::JobRepository::new(db), bus);

    let (job_id, token) = jm
        .create_job(luma_storage::jobs::JobType::Import, 10, None)
        .await;

    // Monotonicity + upper clamp
    jm.update_progress(&job_id, "stage1", 5, 0, None).await;
    jm.update_progress(&job_id, "stage1", 3, 0, None).await;
    let p1 = jm.get_job_progress(&job_id).await.expect("progress 1");
    assert_eq!(p1.current, 5, "Progress must not regress");

    jm.update_progress(&job_id, "stage2", 25, 0, None).await;
    let p2 = jm.get_job_progress(&job_id).await.expect("progress 2");
    assert_eq!(p2.current, 10, "Progress must clamp to total_units");

    // Cancel and verify terminal state rejects subsequent transitions
    assert!(jm.cancel_job(&job_id).await);
    assert!(token.is_cancelled());
    assert!(
        !jm.cancel_job(&job_id).await,
        "Re-cancelling terminal job returns false"
    );

    jm.update_progress(&job_id, "after_cancel", 10, 0, None)
        .await;
    jm.complete_job(&job_id, Some("should be ignored")).await;
    jm.fail_job(&job_id, "should be ignored").await;

    let final_p = jm.get_job_progress(&job_id).await.expect("final progress");
    assert_eq!(final_p.status, luma_storage::jobs::JobStatus::Cancelled);

    // Shutdown sync cancellation
    let (job2, token2) = jm
        .create_job(luma_storage::jobs::JobType::IndexRebuild, 2, None)
        .await;
    let cancelled_count = jm.cancel_all_active_sync();
    assert_eq!(cancelled_count, 1);
    assert!(token2.is_cancelled());
    let p_job2 = jm.get_job_progress(&job2).await.expect("job2");
    assert_eq!(p_job2.status, luma_storage::jobs::JobStatus::Cancelled);
}

#[test]
fn test_migrations_fresh_v6_and_upgrade_from_v4() {
    let dir = tempdir().expect("tempdir");
    let db_path = dir.path().join("mig_test.db");

    // 1. Fresh DB reaches V6
    let fresh_db = Database::open(&db_path).expect("fresh db");
    let v: i64 = fresh_db
        .with_conn(|conn| {
            let max_v: i64 = conn.query_row(
                "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
                [],
                |r| r.get(0),
            )?;
            Ok(max_v)
        })
        .expect("version");
    assert_eq!(v, 6);
    drop(fresh_db);

    // 2. Simulate a V4 database with existing data, then upgrade to V6
    let mut conn = rusqlite::Connection::open(&db_path).expect("raw conn");
    conn.execute_batch(
        "DROP TABLE IF EXISTS pending_fs_operations;
         DROP INDEX IF EXISTS idx_books_active_title;
         DELETE FROM schema_migrations WHERE version >= 5;
         INSERT INTO books (id, title, device_id, created_at, updated_at)
         VALUES ('b_upgrade', 'Legacy Book', 'dev1', datetime('now'), datetime('now'));",
    )
    .expect("downgrade to v4 with seeded book");

    luma_storage::migrations::run_migrations(&mut conn).expect("upgrade to v6");

    let upgraded_ver: i64 = conn
        .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
            r.get(0)
        })
        .expect("max ver");
    assert_eq!(upgraded_ver, 6);

    let title: String = conn
        .query_row("SELECT title FROM books WHERE id = 'b_upgrade'", [], |r| {
            r.get(0)
        })
        .expect("preserved book");
    assert_eq!(title, "Legacy Book");

    let pending_table_exists: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='pending_fs_operations'",
            [],
            |r| r.get(0),
        )
        .expect("table check");
    assert_eq!(pending_table_exists, 1);
}

#[tokio::test]
async fn test_diagnostics_reports_incomplete_fs_ops_and_failed_jobs() {
    let dir = tempdir().expect("tempdir");
    let db = Database::open(dir.path().join("luma.db")).expect("db");
    let file_service = FileService::new(dir.path());
    let bus = EventBus::default();
    let cache = CacheManager::new();
    let jm = luma_storage::jobs::JobManager::new(
        luma_storage::repos::JobRepository::new(db.clone()),
        bus,
    );

    luma_storage::repos::PendingFsOpRepository::new(db.clone())
        .record_pending(
            luma_storage::repos::PendingFsOpType::Delete,
            "book_x",
            None,
            Some("/tmp/nonexistent"),
        )
        .expect("record pending");

    let (job_id, _) = jm
        .create_job(luma_storage::jobs::JobType::Import, 1, None)
        .await;
    jm.fail_job(&job_id, "simulated failure").await;

    let diag = luma_storage::services::DiagnosticsService::new(db, file_service, jm, cache);
    let report = diag.run_diagnostics().await.expect("run diagnostics");

    assert_eq!(
        report.overall_status,
        luma_storage::services::HealthStatus::Degraded
    );
    assert_eq!(
        report.metrics.get("pending_fs_ops_pending"),
        Some(&serde_json::json!(1))
    );
    assert_eq!(
        report.metrics.get("recent_failed_jobs"),
        Some(&serde_json::json!(1))
    );
    let fs_rec = report
        .subsystems
        .iter()
        .find(|s| s.name == "FilesystemRecovery")
        .expect("FilesystemRecovery subsystem");
    assert_eq!(
        fs_rec.status,
        luma_storage::services::HealthStatus::Degraded
    );
}
