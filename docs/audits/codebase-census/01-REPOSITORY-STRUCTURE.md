# 01 — Repository Structure

## 1. Rust Workspace (`crates/` + `apps/desktop/src-tauri/`)
- **`crates/luma-core`**: Domain models (`Book`, `BookFile`, `Annotation`, `Bookmark`, `Note`, `Flashcard`, `ResearchProject`, etc.), typed IDs (`BookId`, `OperationId`, etc.), `LumaError`.
- **`crates/luma-anchor`**: Text normalization, fuzzy anchor resolution (`resilience`), similarity scoring.
- **`crates/luma-reader`**: Format detection (`detector.rs`), canonical document abstraction (`canonical.rs`), extractors (`epub`, `pdf`, `cbz`, `text`), reading sessions.
- **`crates/luma-storage`**: SQLite `Database` (WAL + `query_only` reader separation), `migrations.rs` (V1–V6), 16 repositories (`repos/*_repo.rs`), 14 application services (`services/*_service.rs`), `EventBus` (`events/mod.rs`), `JobManager` (`jobs/mod.rs`), `CacheManager`, `FileService`, `CoverStore`.
- **`crates/luma-search`**: FTS5 query/indexing primitives (`sqlite_fts.rs`).
- **`crates/luma-security`**: Archive extraction safety limits, path traversal checks, HTML sanitizer.
- **`crates/luma-ai`**: AI provider configuration & summary request/response structs (`AiProviderConfig`, `SummaryRequest`, `SummaryResponse`) — no runtime inference client.
- **`crates/luma-sync`**: Sync domain models (`OperationType`, `ChangeRecord`, `SyncBatch`, `ConflictResolutionStrategy`) — no transport/pairing.
- **`apps/desktop/src-tauri`**: `LumaAppContext` (`context.rs`), 88 registered Tauri IPC commands (`commands/*.rs`), `main.rs` lifecycle & event bridge.

## 2. Frontend Workspace (`apps/desktop/src/` + `packages/`)
- **Shared Packages (`packages/`):** `@luma/ui`, `@luma/design-system`, `@luma/shared-types`, `@luma/library-ui`, `@luma/reader-ui`, `@luma/annotation-ui`.
- **Desktop Entry (`apps/desktop/src/`):**
  - `app/`: `App.tsx`, `ErrorBoundary.tsx`
  - `state/`: `readerState.ts` (Zustand store), `readerContext.tsx`
  - `lib/`: `tauri.ts` (`LumaApiClient` with 96 async methods + `MockDataStore`), `applicationBootstrap.ts`, `sanitizeHtml.ts`, `perfTelemetry.ts`
  - `features/library/`: `LibraryView.tsx`, `LumaHomeView.tsx`, `LibrarySidebar.tsx`, `LibraryToolbar.tsx`, `BookCard`/`BookTable`, `BookCoverThumbnail.tsx`, `BookDetailsDrawer.tsx`, `MetadataEditModal.tsx`, `CollectionModal.tsx`, `DuplicateReviewModal.tsx`, `ImportProgressModal.tsx`, `DropZoneOverlay.tsx`, `WorkspaceSectionSwitch.tsx`
  - `features/reader/`: `ReaderView.tsx`, `EpubReaderView.tsx`, `PdfReaderView.tsx`, `PdfPageCanvas.tsx`, `CbzReaderView.tsx`, `EInkReaderView.tsx`, `ReaderSidebar.tsx`, `TextSelectionToolbar.tsx`, `TypographySettingsDrawer.tsx`, `highlightEngine.ts`, `pdfHighlight.ts`
  - `features/workspace/`: `KnowledgeHome.tsx`, `NotesWorkspace.tsx`, `StudyFlashcards.tsx`, `ResearchProjectWorkspace.tsx`
  - `features/annotations/`: `GlobalAnnotationCenter.tsx`, `AnnotationList.tsx`, `AnnotationRepairWorkflow.tsx`
  - `features/intelligence/`: `ReadingIntelligenceDashboard.tsx`
  - `features/settings/` & `features/palette/`: `SettingsModal.tsx`, `CommandPaletteModal.tsx`
  - `features/devices/` & `features/plugins/`: `SyncDeviceCenter.tsx`, `IntegrationsPluginsView.tsx`
