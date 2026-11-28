use luma_core::error::{LumaError, Result};
use luma_core::models::knowledge::{
    Flashcard, Note, ResearchDraft, ResearchEvidence, ResearchProject, ResearchQuestion,
    StudyReview,
};

use crate::db::Database;
use crate::repos::{
    FlashcardRepository, NoteRepository, ResearchRepository, StudyReviewRepository,
};

/// Application service for notes, flashcards, study reviews, and research workspaces.
#[derive(Clone)]
pub struct KnowledgeService {
    db: Database,
}

impl KnowledgeService {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list_notes(&self) -> Result<Vec<Note>> {
        NoteRepository::new(self.db.clone())
            .list_all()
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn save_note(&self, note: &Note) -> Result<()> {
        NoteRepository::new(self.db.clone())
            .insert(note)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn delete_note(&self, id: &str) -> Result<()> {
        NoteRepository::new(self.db.clone())
            .delete(id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn list_flashcards(&self) -> Result<Vec<Flashcard>> {
        FlashcardRepository::new(self.db.clone())
            .list_all()
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn create_flashcard(&self, flashcard: &Flashcard) -> Result<()> {
        FlashcardRepository::new(self.db.clone())
            .insert(flashcard)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn delete_flashcard(&self, id: &str) -> Result<()> {
        FlashcardRepository::new(self.db.clone())
            .delete(id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn record_study_review(&self, review: &StudyReview) -> Result<()> {
        StudyReviewRepository::new(self.db.clone())
            .insert(review)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn list_research_projects(&self) -> Result<Vec<ResearchProject>> {
        ResearchRepository::new(self.db.clone())
            .list_projects()
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn create_research_project(&self, project: &ResearchProject) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .insert_project(project)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn delete_research_project(&self, id: &str) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .delete_project(id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn list_research_questions(&self, project_id: &str) -> Result<Vec<ResearchQuestion>> {
        ResearchRepository::new(self.db.clone())
            .list_questions_by_project(project_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn create_research_question(&self, question: &ResearchQuestion) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .insert_question(question)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn list_research_evidence(&self, project_id: &str) -> Result<Vec<ResearchEvidence>> {
        ResearchRepository::new(self.db.clone())
            .list_evidence_by_project(project_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn create_research_evidence(&self, evidence: &ResearchEvidence) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .insert_evidence(evidence)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn delete_research_evidence(&self, id: &str) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .delete_evidence(id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn save_research_draft(&self, draft: &ResearchDraft) -> Result<()> {
        ResearchRepository::new(self.db.clone())
            .save_draft(draft)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }

    pub fn get_research_draft(&self, project_id: &str) -> Result<Option<ResearchDraft>> {
        ResearchRepository::new(self.db.clone())
            .get_draft_by_project(project_id)
            .map_err(|e| LumaError::StorageError(e.to_string()))
    }
}
