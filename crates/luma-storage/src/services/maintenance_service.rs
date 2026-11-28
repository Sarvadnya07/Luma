use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;

use luma_core::error::{LumaError, Result};
use luma_core::models::book::FileAvailability;

use crate::cache::CacheManager;
use crate::db::Database;
use crate::events::{DomainEvent, EventBus};
use crate::files::FileService;
use crate::repos::BookFileRepository;
use crate::services::SearchService;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MaintenanceResult {
    pub operation: String,
    pub items_processed: usize,
    pub duration_ms: f64,
    pub message: String,
}

#[derive(Clone)]
pub struct MaintenanceService {
    db: Database,
    file_service: FileService,
    search_service: SearchService,
    cache: CacheManager,
    event_bus: EventBus,
}

impl MaintenanceService {
    pub fn new(
        db: Database,
        file_service: FileService,
        search_service: SearchService,
        cache: CacheManager,
        event_bus: EventBus,
    ) -> Self {
        Self {
            db,
            file_service,
            search_service,
            cache,
            event_bus,
        }
    }

    /// Reconcile file availability against the filesystem
    pub fn reconcile_files(&self) -> Result<MaintenanceResult> {
        let start = std::time::Instant::now();
        let file_repo = BookFileRepository::new(self.db.clone());
        let files = file_repo
            .list_all()
            .map_err(|e| LumaError::StorageError(e.to_string()))?;
        let mut updated = 0;

        for file in files {
            let path = Path::new(&file.relative_path);
            let new_avail = if !path.exists() {
                FileAvailability::Missing
            } else if let Ok(meta) = fs::metadata(path) {
                if meta.len() != file.file_size_bytes {
                    FileAvailability::Changed
                } else {
                    FileAvailability::Available
                }
            } else {
                FileAvailability::Invalid
            };

            if new_avail != file.availability
                && file_repo.update_availability(&file.id, new_avail).is_ok()
            {
                updated += 1;
            }
        }

        let duration_ms = start.elapsed().as_secs_f64() * 1000.0;
        self.event_bus.publish(DomainEvent::LibraryReconciled {
            reconciled_count: updated,
        });

        Ok(MaintenanceResult {
            operation: "reconcile_files".to_string(),
            items_processed: updated,
            duration_ms,
            message: format!("Reconciled files: {} status updates made", updated),
        })
    }

    /// Rebuild search index
    pub async fn rebuild_search_index(&self) -> Result<MaintenanceResult> {
        let start = std::time::Instant::now();
        let count = self.search_service.rebuild_index().await?;
        let duration_ms = start.elapsed().as_secs_f64() * 1000.0;

        Ok(MaintenanceResult {
            operation: "rebuild_search_index".to_string(),
            items_processed: count,
            duration_ms,
            message: format!("FTS5 search index rebuilt with {} books", count),
        })
    }

    /// Clean memory caches and staging area
    pub async fn cleanup_caches(&self) -> Result<MaintenanceResult> {
        let start = std::time::Instant::now();
        self.cache.clear_all().await;
        let staged_cleaned = self.file_service.cleanup_staging().unwrap_or(0);
        let duration_ms = start.elapsed().as_secs_f64() * 1000.0;

        Ok(MaintenanceResult {
            operation: "cleanup_caches".to_string(),
            items_processed: staged_cleaned,
            duration_ms,
            message: format!(
                "In-memory caches cleared, {} staging files removed",
                staged_cleaned
            ),
        })
    }

    /// Run SQLite WAL checkpoint, VACUUM, and optimize
    pub fn vacuum_database(&self) -> Result<MaintenanceResult> {
        let start = std::time::Instant::now();
        self.db
            .with_conn(|conn| {
                let _ = conn.execute("PRAGMA wal_checkpoint(TRUNCATE);", []);
                conn.execute("PRAGMA optimize;", [])?;
                conn.execute("VACUUM;", [])?;
                Ok(())
            })
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        let duration_ms = start.elapsed().as_secs_f64() * 1000.0;

        Ok(MaintenanceResult {
            operation: "vacuum_database".to_string(),
            items_processed: 1,
            duration_ms,
            message: "Database VACUUM and optimization executed successfully".to_string(),
        })
    }

    /// Reconcile incomplete or failed filesystem operations recorded in `pending_fs_operations`.
    pub fn reconcile_pending_operations(&self) -> Result<MaintenanceResult> {
        let start = std::time::Instant::now();
        let pending_repo = crate::repos::PendingFsOpRepository::new(self.db.clone());
        let ops = pending_repo
            .list_unresolved()
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        let library_root = self
            .file_service
            .library_dir()
            .canonicalize()
            .unwrap_or_else(|_| self.file_service.library_dir().to_path_buf());
        let covers_root = self
            .file_service
            .covers_dir()
            .canonicalize()
            .unwrap_or_else(|_| self.file_service.covers_dir().to_path_buf());
        let staging_root = self
            .file_service
            .staging_dir()
            .canonicalize()
            .unwrap_or_else(|_| self.file_service.staging_dir().to_path_buf());

        let mut resolved = 0usize;

        for op in ops {
            match op.op_type {
                crate::repos::PendingFsOpType::Import => {
                    let mut op_error: Option<String> = None;

                    if let Some(ref src) = op.source_path {
                        let src_path = Path::new(src);
                        if src_path.exists()
                            && src_path
                                .canonicalize()
                                .map(|c| c.starts_with(&staging_root))
                                .unwrap_or(false)
                        {
                            if let Err(e) = fs::remove_file(src_path) {
                                op_error =
                                    Some(format!("Failed to clean staging file {}: {}", src, e));
                            }
                        }
                    }

                    if op_error.is_none() {
                        if let Some(ref target) = op.target_path {
                            let target_path = Path::new(target);
                            if target_path.exists() {
                                let is_referenced = self
                                    .db
                                    .with_conn(|conn| {
                                        let count: i64 = conn.query_row(
                                            "SELECT COUNT(*) FROM book_files WHERE relative_path = ?1 OR canonical_path = ?1",
                                            rusqlite::params![target],
                                            |r| r.get(0),
                                        )?;
                                        Ok(count > 0)
                                    })
                                    .unwrap_or(true);

                                if !is_referenced
                                    && target_path
                                        .canonicalize()
                                        .map(|c| c.starts_with(&library_root))
                                        .unwrap_or(false)
                                {
                                    if let Err(e) = fs::remove_file(target_path) {
                                        op_error = Some(format!(
                                            "Failed to remove orphaned import target {}: {}",
                                            target, e
                                        ));
                                    }
                                }
                            }
                        }
                    }

                    match op_error {
                        None => {
                            if pending_repo.mark_completed(&op.id).is_ok() {
                                resolved += 1;
                            }
                        }
                        Some(err) => {
                            let _ = pending_repo.mark_failed(&op.id, &err);
                        }
                    }
                }
                crate::repos::PendingFsOpType::Delete => {
                    let Some(ref target) = op.target_path else {
                        if pending_repo.mark_completed(&op.id).is_ok() {
                            resolved += 1;
                        }
                        continue;
                    };

                    let target_path = Path::new(target);
                    if !target_path.exists() {
                        if pending_repo.mark_completed(&op.id).is_ok() {
                            resolved += 1;
                        }
                        continue;
                    }

                    let is_owned = target_path
                        .canonicalize()
                        .map(|c| c.starts_with(&library_root) || c.starts_with(&covers_root))
                        .unwrap_or(false);

                    if !is_owned {
                        if pending_repo.mark_completed(&op.id).is_ok() {
                            resolved += 1;
                        }
                        continue;
                    }

                    let is_referenced = self
                        .db
                        .with_conn(|conn| {
                            let file_refs: i64 = conn.query_row(
                                "SELECT COUNT(*) FROM book_files WHERE relative_path = ?1 OR canonical_path = ?1",
                                rusqlite::params![target],
                                |r| r.get(0),
                            )?;
                            let cover_refs: i64 = conn.query_row(
                                "SELECT COUNT(*) FROM books WHERE cover_image_path = ?1",
                                rusqlite::params![target],
                                |r| r.get(0),
                            )?;
                            Ok(file_refs > 0 || cover_refs > 0)
                        })
                        .unwrap_or(true);

                    if is_referenced {
                        if pending_repo.mark_completed(&op.id).is_ok() {
                            resolved += 1;
                        }
                        continue;
                    }

                    match fs::remove_file(target_path) {
                        Ok(()) => {
                            if pending_repo.mark_completed(&op.id).is_ok() {
                                resolved += 1;
                            }
                        }
                        Err(e) => {
                            let _ = pending_repo.mark_failed(&op.id, &e.to_string());
                        }
                    }
                }
            }
        }

        let duration_ms = start.elapsed().as_secs_f64() * 1000.0;
        Ok(MaintenanceResult {
            operation: "reconcile_pending_operations".to_string(),
            items_processed: resolved,
            duration_ms,
            message: format!("Reconciled {} pending filesystem operations", resolved),
        })
    }
}
