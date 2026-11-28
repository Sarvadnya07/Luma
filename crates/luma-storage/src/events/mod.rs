use luma_core::ids::{AnnotationId, BookId, BookmarkId, FileId};
use luma_core::models::book::DocumentFormat;
use serde::{Deserialize, Serialize};
use tokio::sync::broadcast;

// ============================================================================
// Constants – default channel capacity
// ============================================================================

/// Default capacity for the broadcast channel.
/// This allows up to 256 events to be buffered before subscribers start lagging.
pub const DEFAULT_EVENT_CHANNEL_CAPACITY: usize = 256;

// ============================================================================
// DomainEvent Enum
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", content = "payload")]
pub enum DomainEvent {
    BookImported {
        book_id: BookId,
        title: String,
        format: DocumentFormat,
    },
    BookUpdated {
        book_id: BookId,
    },
    BookTrashed {
        book_id: BookId,
    },
    BookRestored {
        book_id: BookId,
    },
    BookDeleted {
        book_id: BookId,
    },
    BookFileChanged {
        book_id: BookId,
        file_id: FileId,
    },
    AnnotationCreated {
        book_id: BookId,
        annotation_id: AnnotationId,
    },
    AnnotationUpdated {
        book_id: BookId,
        annotation_id: AnnotationId,
    },
    AnnotationDeleted {
        book_id: BookId,
        annotation_id: AnnotationId,
    },
    BookmarkCreated {
        book_id: BookId,
        bookmark_id: BookmarkId,
    },
    BookmarkDeleted {
        book_id: BookId,
        bookmark_id: BookmarkId,
    },
    ReadingProgressChanged {
        book_id: BookId,
        progress_percentage: f64,
    },
    JobProgressUpdated {
        job_id: String,
        job_type: String,
        status: String,
        completed: u32,
        total: u32,
        message: Option<String>,
    },
    JobCompleted {
        job_id: String,
        job_type: String,
    },
    JobFailed {
        job_id: String,
        job_type: String,
        error: String,
    },
    SearchIndexUpdated {
        book_id: Option<BookId>,
    },
    LibraryReconciled {
        reconciled_count: usize,
    },
    BackupCompleted {
        backup_id: String,
    },
    SettingsChanged {
        key: String,
    },
}

/// Explicit classification of domain events for delivery & reload semantics.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum EventCategory {
    Informational,
    Progress,
    UiInvalidation,
    CriticalStateTransition,
}

impl DomainEvent {
    pub fn category(&self) -> EventCategory {
        match self {
            Self::JobProgressUpdated { .. } => EventCategory::Progress,
            Self::JobCompleted { .. } | Self::JobFailed { .. } | Self::BackupCompleted { .. } => {
                EventCategory::CriticalStateTransition
            }
            Self::BookImported { .. }
            | Self::BookUpdated { .. }
            | Self::BookFileChanged { .. }
            | Self::BookTrashed { .. }
            | Self::BookRestored { .. }
            | Self::BookDeleted { .. }
            | Self::AnnotationCreated { .. }
            | Self::AnnotationUpdated { .. }
            | Self::AnnotationDeleted { .. }
            | Self::BookmarkCreated { .. }
            | Self::BookmarkDeleted { .. }
            | Self::SearchIndexUpdated { .. }
            | Self::LibraryReconciled { .. }
            | Self::SettingsChanged { .. } => EventCategory::UiInvalidation,
            Self::ReadingProgressChanged { .. } => EventCategory::Informational,
        }
    }
}

// ============================================================================
// EventBus
// ============================================================================

/// An event bus that broadcasts post-commit domain events to multiple subscribers.
///
/// Delivery semantics:
/// - SQLite remains authoritative; events are notifications emitted after persistence commits.
/// - Slow or dropped subscribers never block other subscribers or fail committed mutations.
/// - Lagged subscribers receive `RecvError::Lagged(skipped)` and reload authoritative state.
#[derive(Clone)]
pub struct EventBus {
    sender: broadcast::Sender<DomainEvent>,
}

impl Default for EventBus {
    fn default() -> Self {
        Self::with_capacity(DEFAULT_EVENT_CHANNEL_CAPACITY)
    }
}

impl EventBus {
    /// Creates a new event bus with the default channel capacity.
    pub fn new() -> Self {
        Self::default()
    }

    /// Creates a new event bus with a custom channel capacity.
    pub fn with_capacity(capacity: usize) -> Self {
        let (sender, _) = broadcast::channel(capacity);
        Self { sender }
    }

    /// Publishes an event to all active subscribers without failing or blocking on 0 receivers.
    pub fn publish(&self, event: DomainEvent) {
        let _ = self.try_publish(event);
    }

    /// Publishes an event and returns the number of active subscribers that received it.
    pub fn try_publish(&self, event: DomainEvent) -> usize {
        self.sender.send(event).unwrap_or(0)
    }

    /// Returns the number of currently active subscribers.
    pub fn subscriber_count(&self) -> usize {
        self.sender.receiver_count()
    }

    /// Subscribes to the event bus, returning a receiver that will receive future events.
    pub fn subscribe(&self) -> broadcast::Receiver<DomainEvent> {
        self.sender.subscribe()
    }
}
