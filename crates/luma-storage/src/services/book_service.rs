use luma_core::error::{LumaError, Result};
use luma_core::ids::BookId;
use luma_core::models::book::{Book, BookFile, ReadingStatus};
use luma_core::models::ingest::CoverImage;
use serde::{Deserialize, Serialize};

use crate::cache::CacheManager;
use crate::db::Database;
use crate::events::{DomainEvent, EventBus};
use crate::files::FileService;
use crate::repos::{BookFileRepository, BookRepository, CoverRepository};

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct UpdateBookMetadataRequest {
    pub title: String,
    pub subtitle: Option<String>,
    pub description: Option<String>,
    pub publisher: Option<String>,
    pub published_date: Option<String>,
    pub language: Option<String>,
    pub isbn: Option<String>,
}

#[derive(Clone)]
pub struct BookService {
    db: Database,
    event_bus: EventBus,
    cache: CacheManager,
    file_service: Option<FileService>,
}

impl BookService {
    pub fn new(db: Database, event_bus: EventBus, cache: CacheManager) -> Self {
        Self {
            db,
            event_bus,
            cache,
            file_service: None,
        }
    }

    pub fn with_file_service(mut self, file_service: FileService) -> Self {
        self.file_service = Some(file_service);
        self
    }

    pub fn get_by_id(&self, book_id: &BookId) -> Result<Option<Book>> {
        let repo = BookRepository::new(self.db.clone());
        repo.get_by_id(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn list_files(&self, book_id: &BookId) -> Result<Vec<BookFile>> {
        BookFileRepository::new(self.db.clone())
            .list_by_book_id(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn attach_cover(&self, book: &Book, saved_cover: &CoverImage) -> Result<()> {
        CoverRepository::new(self.db.clone())
            .insert(saved_cover)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        let mut updated_book = book.clone();
        updated_book.cover_image_id = Some(saved_cover.id);
        updated_book.cover_image_path = Some(saved_cover.relative_path.clone());
        BookRepository::new(self.db.clone())
            .update(&updated_book)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        Ok(())
    }

    pub async fn update_metadata(
        &self,
        book_id: &BookId,
        metadata: UpdateBookMetadataRequest,
    ) -> Result<Book> {
        let repo = BookRepository::new(self.db.clone());

        let mut book = repo
            .get_by_id(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))?
            .ok_or_else(|| LumaError::NotFound {
                entity_type: "Book".to_string(),
                id: book_id.to_string(),
            })?;

        book.title = metadata.title;
        book.subtitle = metadata.subtitle;
        book.description = metadata.description;
        book.publisher = metadata.publisher;
        book.published_date = metadata.published_date;
        book.language = metadata.language;
        book.isbn = metadata.isbn;
        book.sync.version.0 += 1;
        book.sync.updated_at = chrono::Utc::now();

        repo.update(&book)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        // Invalidate caches
        self.cache.invalidate_book(&book_id.to_string()).await;

        // Publish event
        self.event_bus
            .publish(DomainEvent::BookUpdated { book_id: *book_id });

        Ok(book)
    }

    pub async fn set_reading_status(&self, book_id: &BookId, status: ReadingStatus) -> Result<()> {
        let repo = BookRepository::new(self.db.clone());
        repo.set_reading_status(book_id, status)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        self.cache.invalidate_book(&book_id.to_string()).await;
        self.event_bus
            .publish(DomainEvent::BookUpdated { book_id: *book_id });

        Ok(())
    }

    pub async fn trash_book(&self, book_id: &BookId) -> Result<()> {
        let repo = BookRepository::new(self.db.clone());
        repo.move_to_trash(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        self.cache.invalidate_book(&book_id.to_string()).await;
        self.event_bus
            .publish(DomainEvent::BookTrashed { book_id: *book_id });

        Ok(())
    }

    pub async fn restore_book(&self, book_id: &BookId) -> Result<()> {
        let repo = BookRepository::new(self.db.clone());
        repo.restore_from_trash(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        self.cache.invalidate_book(&book_id.to_string()).await;
        self.event_bus
            .publish(DomainEvent::BookRestored { book_id: *book_id });

        Ok(())
    }

    pub async fn delete_book_permanently(&self, book_id: &BookId) -> Result<()> {
        let book_id_str = book_id.to_string();

        // Atomically collect unreferenced owned file/cover paths and delete DB records
        let (paths_to_delete, cover_to_delete) = self
            .db
            .with_write_conn(|conn| {
                let tx = conn.transaction()?;

                let cover_path: Option<String> = tx
                    .query_row(
                        "SELECT cover_image_path FROM books WHERE id = ?1",
                        rusqlite::params![book_id_str],
                        |r| r.get(0),
                    )
                    .ok()
                    .flatten();

                let mut file_paths = Vec::new();
                {
                    let mut stmt = tx.prepare(
                        "SELECT relative_path, canonical_path FROM book_files WHERE book_id = ?1",
                    )?;
                    let rows = stmt.query_map(rusqlite::params![book_id_str], |r| {
                        Ok((r.get::<_, String>(0)?, r.get::<_, Option<String>>(1)?))
                    })?;
                    for row in rows {
                        let (rel, can) = row?;
                        let path = can.unwrap_or(rel);
                        let ref_count: i64 = tx.query_row(
                            "SELECT COUNT(*) FROM book_files WHERE book_id != ?1 AND (relative_path = ?2 OR canonical_path = ?2)",
                            rusqlite::params![book_id_str, path],
                            |r| r.get(0),
                        )?;
                        if ref_count == 0 {
                            file_paths.push(path);
                        }
                    }
                }

                let unreferenced_cover = if let Some(cp) = cover_path {
                    let cover_refs: i64 = tx.query_row(
                        "SELECT COUNT(*) FROM books WHERE id != ?1 AND cover_image_path = ?2",
                        rusqlite::params![book_id_str, cp],
                        |r| r.get(0),
                    )?;
                    if cover_refs == 0 {
                        Some(cp)
                    } else {
                        None
                    }
                } else {
                    None
                };

                tx.execute(
                    "DELETE FROM books_fts WHERE book_id = ?1",
                    rusqlite::params![book_id_str],
                )?;
                tx.execute(
                    "DELETE FROM books WHERE id = ?1",
                    rusqlite::params![book_id_str],
                )?;
                tx.commit()?;
                Ok((file_paths, unreferenced_cover))
            })
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        // Clean up physical files owned by Luma after DB commit, tracking pending FS ops
        let mut fs_errors = Vec::new();
        if let Some(ref fs_svc) = self.file_service {
            let pending_fs_repo = crate::repos::PendingFsOpRepository::new(self.db.clone());
            let library_root = fs_svc
                .library_dir()
                .canonicalize()
                .unwrap_or_else(|_| fs_svc.library_dir().to_path_buf());
            let covers_root = fs_svc
                .covers_dir()
                .canonicalize()
                .unwrap_or_else(|_| fs_svc.covers_dir().to_path_buf());

            for p_str in paths_to_delete {
                let p = std::path::Path::new(&p_str);
                if p.exists() {
                    let is_owned = p
                        .canonicalize()
                        .map(|c| c.starts_with(&library_root))
                        .unwrap_or(false);
                    if is_owned {
                        let op_id = pending_fs_repo
                            .record_pending(
                                crate::repos::PendingFsOpType::Delete,
                                &book_id_str,
                                None,
                                Some(&p_str),
                            )
                            .ok();
                        match std::fs::remove_file(p) {
                            Ok(()) => {
                                if let Some(ref oid) = op_id {
                                    let _ = pending_fs_repo.mark_completed(oid);
                                }
                            }
                            Err(e) => {
                                tracing::warn!(path = %p.display(), error = %e, "Failed to delete book file");
                                if let Some(ref oid) = op_id {
                                    let _ = pending_fs_repo.mark_failed(oid, &e.to_string());
                                }
                                fs_errors.push(format!("{}: {}", p.display(), e));
                            }
                        }
                    }
                }
            }

            if let Some(cover_rel) = cover_to_delete {
                let cover_path = fs_svc.covers_dir().join(&cover_rel);
                if cover_path.exists() {
                    let is_owned = cover_path
                        .canonicalize()
                        .map(|c| c.starts_with(&covers_root))
                        .unwrap_or(false);
                    if is_owned {
                        let cover_str = cover_path.to_string_lossy().to_string();
                        let op_id = pending_fs_repo
                            .record_pending(
                                crate::repos::PendingFsOpType::Delete,
                                &book_id_str,
                                None,
                                Some(&cover_str),
                            )
                            .ok();
                        match std::fs::remove_file(&cover_path) {
                            Ok(()) => {
                                if let Some(ref oid) = op_id {
                                    let _ = pending_fs_repo.mark_completed(oid);
                                }
                            }
                            Err(e) => {
                                tracing::warn!(path = %cover_path.display(), error = %e, "Failed to delete cover file");
                                if let Some(ref oid) = op_id {
                                    let _ = pending_fs_repo.mark_failed(oid, &e.to_string());
                                }
                                fs_errors.push(format!("{}: {}", cover_path.display(), e));
                            }
                        }
                    }
                }
            }
        }

        self.cache.invalidate_book(&book_id_str).await;
        self.event_bus
            .publish(DomainEvent::BookDeleted { book_id: *book_id });

        if !fs_errors.is_empty() {
            return Err(LumaError::StorageError(format!(
                "Book record deleted, but failed to remove managed file(s): {}",
                fs_errors.join("; ")
            )));
        }

        Ok(())
    }
}
