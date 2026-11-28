use crate::db::Database;
use crate::error::StorageResult;
use luma_core::ids::OperationId;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::str::FromStr;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PendingFsOpType {
    Import,
    Delete,
}

impl std::fmt::Display for PendingFsOpType {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            PendingFsOpType::Import => write!(f, "import"),
            PendingFsOpType::Delete => write!(f, "delete"),
        }
    }
}

impl std::str::FromStr for PendingFsOpType {
    type Err = String;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.to_lowercase().as_str() {
            "import" => Ok(PendingFsOpType::Import),
            "delete" => Ok(PendingFsOpType::Delete),
            other => Err(format!("Unknown pending FS op type: {}", other)),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PendingFsOpStatus {
    Pending,
    Completed,
    Failed,
}

impl std::fmt::Display for PendingFsOpStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            PendingFsOpStatus::Pending => write!(f, "pending"),
            PendingFsOpStatus::Completed => write!(f, "completed"),
            PendingFsOpStatus::Failed => write!(f, "failed"),
        }
    }
}

impl std::str::FromStr for PendingFsOpStatus {
    type Err = String;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s.to_lowercase().as_str() {
            "pending" => Ok(PendingFsOpStatus::Pending),
            "completed" => Ok(PendingFsOpStatus::Completed),
            "failed" => Ok(PendingFsOpStatus::Failed),
            other => Err(format!("Unknown pending FS op status: {}", other)),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PendingFsOpRecord {
    pub id: OperationId,
    pub op_type: PendingFsOpType,
    pub entity_id: String,
    pub source_path: Option<String>,
    pub target_path: Option<String>,
    pub status: PendingFsOpStatus,
    pub error_details: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Clone)]
pub struct PendingFsOpRepository {
    db: Database,
}

impl PendingFsOpRepository {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn record_pending(
        &self,
        op_type: PendingFsOpType,
        entity_id: &str,
        source_path: Option<&str>,
        target_path: Option<&str>,
    ) -> StorageResult<OperationId> {
        let op_id = OperationId::new();
        let id = op_id.to_string();
        let now = chrono::Utc::now().to_rfc3339();
        let op_type_str = op_type.to_string();
        let status_str = PendingFsOpStatus::Pending.to_string();

        self.db.with_conn(|conn| {
            conn.execute(
                "INSERT INTO pending_fs_operations
                 (id, op_type, entity_id, source_path, target_path, status, error_details, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, NULL, ?7, ?8)",
                params![
                    id,
                    op_type_str,
                    entity_id,
                    source_path,
                    target_path,
                    status_str,
                    now,
                    now
                ],
            )?;
            Ok(())
        })?;

        Ok(op_id)
    }

    pub fn mark_completed(&self, id: &OperationId) -> StorageResult<()> {
        let now = chrono::Utc::now().to_rfc3339();
        let status_str = PendingFsOpStatus::Completed.to_string();
        let id_str = id.to_string();
        self.db.with_conn(|conn| {
            conn.execute(
                "UPDATE pending_fs_operations
                 SET status = ?1, error_details = NULL, updated_at = ?2
                 WHERE id = ?3",
                params![status_str, now, id_str],
            )?;
            Ok(())
        })
    }

    pub fn mark_failed(&self, id: &OperationId, error_details: &str) -> StorageResult<()> {
        let now = chrono::Utc::now().to_rfc3339();
        let status_str = PendingFsOpStatus::Failed.to_string();
        let id_str = id.to_string();
        self.db.with_conn(|conn| {
            conn.execute(
                "UPDATE pending_fs_operations
                 SET status = ?1, error_details = ?2, updated_at = ?3
                 WHERE id = ?4",
                params![status_str, error_details, now, id_str],
            )?;
            Ok(())
        })
    }

    pub fn list_unresolved(&self) -> StorageResult<Vec<PendingFsOpRecord>> {
        self.db.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, op_type, entity_id, source_path, target_path, status, error_details, created_at, updated_at
                 FROM pending_fs_operations
                 WHERE status IN ('pending', 'failed')
                 ORDER BY created_at ASC",
            )?;
            let rows = stmt.query_map([], |row| {
                let id_str: String = row.get(0)?;
                let op_type_str: String = row.get(1)?;
                let status_str: String = row.get(5)?;
                Ok(PendingFsOpRecord {
                    id: OperationId::from_str(&id_str).unwrap_or_else(|_| OperationId::new()),
                    op_type: op_type_str.parse().unwrap_or(PendingFsOpType::Import),
                    entity_id: row.get(2)?,
                    source_path: row.get(3)?,
                    target_path: row.get(4)?,
                    status: status_str.parse().unwrap_or(PendingFsOpStatus::Pending),
                    error_details: row.get(6)?,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            })?;

            let mut results = Vec::new();
            for row in rows {
                results.push(row?);
            }
            Ok(results)
        })
    }

    pub fn count_by_status(&self) -> StorageResult<(usize, usize)> {
        self.db.with_conn(|conn| {
            let pending: i64 = conn.query_row(
                "SELECT COUNT(*) FROM pending_fs_operations WHERE status = 'pending'",
                [],
                |r| r.get(0),
            )?;
            let failed: i64 = conn.query_row(
                "SELECT COUNT(*) FROM pending_fs_operations WHERE status = 'failed'",
                [],
                |r| r.get(0),
            )?;
            Ok((pending.max(0) as usize, failed.max(0) as usize))
        })
    }
}
