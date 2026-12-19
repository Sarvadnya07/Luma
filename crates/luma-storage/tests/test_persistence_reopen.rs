//! Real-SQLite persistence round-trip across a full database close/reopen.
//!
//! Drives the storage layer the desktop commands use (books, reading progress,
//! reading status, annotations, bookmarks, collections, tags), closes every
//! connection, then reopens the same file with a brand-new pool — the same
//! handoff a real app relaunch performs — and asserts both that mutations
//! survived and that deletions stayed deleted.

use luma_core::ids::DeviceId;
use luma_core::models::annotation::{Annotation, AnnotationType};
use luma_core::models::book::{Book, ReadingStatus};
use luma_core::models::reading::{Bookmark, ReadingProgress};
use luma_storage::services::CollectionService;
use luma_storage::{
    AnnotationRepository, BookRepository, BookmarkRepository, CollectionRepository, Database,
    ReadingProgressRepository, TagRepository,
};
use tempfile::TempDir;

fn device() -> DeviceId {
    DeviceId::new()
}

#[test]
fn every_library_mutation_survives_close_and_reopen() {
    let dir = TempDir::new().expect("temp dir");
    let db_path = dir.path().join("luma_persistence.db");
    let device = device();

    // ---------------------------------------------------------------- write
    let (
        book_id,
        kept_annotation_id,
        removed_annotation_id,
        kept_bookmark_id,
        removed_bookmark_id,
        kept_collection_id,
        deleted_collection_id,
        kept_tag_id,
        removed_tag_id,
        kept_locator,
        removed_book_id,
    ) = {
        let db = Database::open(&db_path).expect("open fresh database");
        let book_repo = BookRepository::new(db.clone());
        let progress_repo = ReadingProgressRepository::new(db.clone());
        let annotation_repo = AnnotationRepository::new(db.clone());
        let bookmark_repo = BookmarkRepository::new(db.clone());
        let collection_repo = CollectionRepository::new(db.clone());
        let tag_repo = TagRepository::new(db.clone());
        let collection_service = CollectionService::new(db.clone());

        // Book upsert: insert, then update its title, then trash/restore it.
        let mut book = Book::new("Reopen Persistence", device);
        book_repo.insert(&book).expect("insert book");
        book.title = "Reopen Persistence (revised)".to_string();
        book_repo.update(&book).expect("update book");
        book_repo
            .set_reading_status(&book.id, ReadingStatus::Reading)
            .expect("set reading status");
        book_repo.move_to_trash(&book.id).expect("trash book");
        book_repo
            .restore_from_trash(&book.id)
            .expect("restore book");
        let book_id = book.id.clone();

        // A second book is used for collection membership removal.
        let other = Book::new("Collection Extra", device);
        book_repo.insert(&other).expect("insert second book");
        let other_id = other.id.clone();

        // Reading progress page save.
        let progress = ReadingProgress::new(book.id.clone(), "epubcfi(/6/14!/4/2:0)", device)
            .with_progress(0.42)
            .with_chapter("Chapter IV")
            .with_page_number(7)
            .with_total_pages(20);
        progress_repo.save(&progress).expect("save progress");

        // Annotation: one kept, one created and deleted.
        let kept = Annotation::new(
            book.id.clone(),
            AnnotationType::Highlight,
            "persisted quote",
            "{\"locator\":\"epubcfi(/6/14!/4/2:0)\"}",
            device,
        );
        let removed = Annotation::new(
            book.id.clone(),
            AnnotationType::Highlight,
            "deleted quote",
            "{\"locator\":\"epubcfi(/6/14!/4/4:0)\"}",
            device,
        );
        annotation_repo.insert(&kept).expect("insert annotation");
        annotation_repo
            .insert(&removed)
            .expect("insert removed annotation");
        annotation_repo
            .delete(&removed.id)
            .expect("delete annotation");

        // Bookmark: one kept, one created and deleted.
        let kept_bm = Bookmark::new(book.id.clone(), "epubcfi(/6/14!/4/6:0)", device)
            .with_chapter("Chapter IV")
            .with_title("Kept bookmark");
        let removed_bm = Bookmark::new(book.id.clone(), "epubcfi(/6/14!/4/8:0)", device)
            .with_title("Deleted bookmark");
        bookmark_repo.insert(&kept_bm).expect("insert bookmark");
        bookmark_repo
            .insert(&removed_bm)
            .expect("insert removed bookmark");
        bookmark_repo
            .delete(&removed_bm.id)
            .expect("delete bookmark");

        // Collection: member add + remove, plus create + delete of a second one.
        let collection = collection_service
            .create_collection("Reopen Shelf", Some("survives relaunch"), device)
            .expect("create collection");
        collection_service
            .add_book_to_collection(&collection.id, &book.id)
            .expect("add book to collection");
        collection_service
            .add_book_to_collection(&collection.id, &other_id)
            .expect("add second book to collection");
        collection_service
            .remove_book_from_collection(&collection.id, &other_id)
            .expect("remove second book from collection");

        let doomed = collection_service
            .create_collection("Doomed Shelf", None, device)
            .expect("create doomed collection");
        collection_service
            .delete_collection(&doomed.id)
            .expect("delete doomed collection");
        assert!(collection_repo
            .list_all()
            .expect("list collections")
            .iter()
            .all(|c| c.id != doomed.id));

        // Tags: one kept, one added then removed.
        let kept_tag = collection_service
            .add_tag_to_book(&book.id, "Persisted Tag", device)
            .expect("add kept tag");
        let removed_tag = collection_service
            .add_tag_to_book(&book.id, "Transient Tag", device)
            .expect("add transient tag");
        collection_service
            .remove_tag_from_book(&book.id, &removed_tag.id)
            .expect("remove transient tag");

        // Sanity: the tag repo and collection repo agree before the restart.
        assert_eq!(
            tag_repo
                .get_tags_for_book(&book.id)
                .expect("tags before reopen")
                .len(),
            1
        );

        let kept_locator = progress.current_locator.clone();

        (
            book_id,
            kept.id,
            removed.id,
            kept_bm.id,
            removed_bm.id,
            collection.id,
            doomed.id,
            kept_tag.id,
            removed_tag.id,
            kept_locator,
            other_id,
        )
        // All repositories (and their Database clones) drop here, closing both
        // writer and reader connections.
    };

    // Prove the data is genuinely on disk before the app reopens: an
    // independent rusqlite connection (no shared state with the crate's
    // Database abstraction) must see the committed mutations.
    {
        let independent =
            rusqlite::Connection::open(&db_path).expect("independent connection to the same file");
        let persisted_books: i64 = independent
            .query_row(
                "SELECT COUNT(*) FROM books WHERE title = ?1",
                ["Reopen Persistence (revised)"],
                |row| row.get(0),
            )
            .expect("count persisted books");
        assert_eq!(
            persisted_books, 1,
            "committed book must be visible to an independent connection before reopen"
        );

        let persisted_progress: i64 = independent
            .query_row(
                "SELECT COUNT(*) FROM reading_progress WHERE book_id = ?1 AND progress_percentage > 0.4",
                [book_id.to_string()],
                |row| row.get(0),
            )
            .expect("count persisted progress");
        assert_eq!(
            persisted_progress, 1,
            "committed reading progress must be flushed to the file before reopen"
        );
    }

    // Negative control: a different database file must NOT see the writes, so
    // the assertions below cannot be satisfied by process-global state or a
    // cached connection.
    {
        let unrelated_path = dir.path().join("unrelated.db");
        let unrelated = Database::open(&unrelated_path).expect("open unrelated database");
        assert!(
            BookRepository::new(unrelated.clone())
                .get_by_id(&book_id)
                .expect("read unrelated database")
                .is_none(),
            "a different database file must not contain the persisted book"
        );
    }

    // --------------------------------------------------------------- reopen
    // Database::open constructs brand-new rusqlite connections for writer and
    // reader (db.rs), so nothing from the write phase can be reused here.
    let db = Database::open(&db_path).expect("reopen database from the same file");
    let book_repo = BookRepository::new(db.clone());
    let progress_repo = ReadingProgressRepository::new(db.clone());
    let annotation_repo = AnnotationRepository::new(db.clone());
    let bookmark_repo = BookmarkRepository::new(db.clone());
    let collection_repo = CollectionRepository::new(db.clone());
    let tag_repo = TagRepository::new(db.clone());

    let book = book_repo
        .get_by_id(&book_id)
        .expect("read book after reopen")
        .expect("book survived reopen");
    assert_eq!(book.title, "Reopen Persistence (revised)");
    assert_eq!(book.reading_status, ReadingStatus::Reading);
    assert_eq!(book.library_state.to_string(), "active");

    let progress = progress_repo
        .get(&book_id)
        .expect("read progress after reopen")
        .expect("progress survived reopen");
    assert!((progress.progress_percentage - 0.42).abs() < f32::EPSILON);
    assert_eq!(progress.current_locator, kept_locator);
    assert_eq!(progress.current_chapter_title.as_deref(), Some("Chapter IV"));
    assert_eq!(progress.current_page_number, Some(7));

    let annotations = annotation_repo
        .list_by_book(&book_id)
        .expect("read annotations after reopen");
    assert_eq!(annotations.len(), 1, "one annotation kept, one deleted");
    assert_eq!(annotations[0].id, kept_annotation_id);
    assert!(annotations.iter().all(|a| a.id != removed_annotation_id));

    let bookmarks = bookmark_repo
        .list_by_book_id(&book_id)
        .expect("read bookmarks after reopen");
    assert_eq!(bookmarks.len(), 1, "one bookmark kept, one deleted");
    assert_eq!(bookmarks[0].id, kept_bookmark_id);
    assert!(bookmarks.iter().all(|b| b.id != removed_bookmark_id));

    let collections = collection_repo
        .list_all()
        .expect("read collections after reopen");
    let shelf = collections
        .iter()
        .find(|c| c.id == kept_collection_id)
        .expect("collection survived reopen");
    assert_eq!(shelf.name, "Reopen Shelf");
    assert_eq!(
        shelf.book_ids,
        vec![book_id.clone()],
        "kept member present, removed member stays removed"
    );
    assert!(
        collections
            .iter()
            .all(|c| c.id != deleted_collection_id),
        "deleted collection stayed deleted"
    );
    assert!(
        !shelf.book_ids.contains(&removed_book_id),
        "removed member did not come back"
    );

    let tags = tag_repo
        .get_tags_for_book(&book_id)
        .expect("read tags after reopen");
    assert_eq!(tags.len(), 1, "one tag kept, one removed");
    assert_eq!(tags[0].id, kept_tag_id);
    assert!(tags.iter().all(|t| t.id != removed_tag_id));
    // The tag entity itself may stay in the taxonomy; only the membership must
    // be gone. Assert it is not attached to any book.
    assert!(
        tag_repo
            .list_all()
            .expect("list tags")
            .iter()
            .any(|t| t.id == removed_tag_id),
        "tag row is retained in the taxonomy"
    );
}
