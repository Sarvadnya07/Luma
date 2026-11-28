use luma_core::error::{LumaError, Result};
use luma_core::ids::{BookId, DeviceId, SessionId};
use luma_core::models::reading::{ReadingProgress, ReadingSession};

use crate::db::Database;
use crate::events::{DomainEvent, EventBus};
use crate::repos::{ReadingAnalytics, ReadingProgressRepository, ReadingSessionRepository};

#[derive(Clone)]
pub struct ReadingProgressService {
    db: Database,
    event_bus: EventBus,
}

impl ReadingProgressService {
    pub fn new(db: Database, event_bus: EventBus) -> Self {
        Self { db, event_bus }
    }

    pub fn get_progress(&self, book_id: &BookId) -> Result<Option<ReadingProgress>> {
        let repo = ReadingProgressRepository::new(self.db.clone());
        repo.get(book_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn save_progress(&self, progress: &ReadingProgress) -> Result<()> {
        let repo = ReadingProgressRepository::new(self.db.clone());
        repo.save(progress)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;

        self.event_bus.publish(DomainEvent::ReadingProgressChanged {
            book_id: progress.book_id,
            progress_percentage: progress.progress_percentage as f64,
        });

        Ok(())
    }

    pub fn start_session(&self, book_id: BookId, start_progress: f32) -> Result<ReadingSession> {
        let session = ReadingSession::start(book_id, DeviceId::new(), start_progress);
        ReadingSessionRepository::new(self.db.clone())
            .insert(&session)
            .map_err(|e| LumaError::StorageError(e.to_string()))?;
        Ok(session)
    }

    pub fn complete_session(
        &self,
        session_id: &SessionId,
        end_progress: f32,
        duration_seconds: u32,
    ) -> Result<()> {
        ReadingSessionRepository::new(self.db.clone())
            .complete_session(session_id, end_progress, duration_seconds)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn get_analytics(&self) -> Result<ReadingAnalytics> {
        ReadingSessionRepository::new(self.db.clone())
            .get_analytics()
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }
}
