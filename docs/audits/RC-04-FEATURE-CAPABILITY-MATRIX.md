# LUMA RC-04 — Feature Capability Matrix (Authoritative)

| Feature | Entry Point | Frontend | Tauri / Service | Backend / Crate | Persistence | Status | Known Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Library Import & Management** | Library Sidebar / Toolbar | `LibraryView.tsx` | `ImportService`, `BookService`, `LibraryService` | `luma-storage` | SQLite (`books`, `book_files`, `pending_fs_operations`) | `IMPLEMENTED` | Local filesystem only |
| **EPUB Reading & Highlights** | Reader | `EpubReaderView.tsx` | `ReaderService`, `AnnotationService` | `luma-reader`, `luma-anchor`, `luma-security` | SQLite (`annotations`, `reading_progress`) | `IMPLEMENTED` | DOM-range anchored |
| **PDF Reading & Highlights** | Reader | `PdfReaderView.tsx`, `PdfPageCanvas.tsx` | `ReaderService`, `AnnotationService` | `luma-reader`, PDF.js | SQLite (`annotations`, `reading_progress`) | `IMPLEMENTED` | Fixed-layout vector textLayer |
| **TXT / MD / HTML Reading** | Reader | `EpubReaderView.tsx` / `ReaderView.tsx` | `ReaderService` | `luma-reader`, `luma-security` | SQLite | `IMPLEMENTED` | Sanitized HTML |
| **CBZ Reading** | Reader | `CbzReaderView.tsx` | `ReaderService` | `luma-reader` (`CbzDocument`) | SQLite | `IMPLEMENTED` | Image sequence (ZIP) |
| **CBR (RAR) Reading** | Reader / Import | `CbzReaderView.tsx` | `ReaderService` | `luma-reader` | — | `INTENTIONALLY_UNAVAILABLE` | RAR extraction not implemented; returns `UnsupportedFormat` |
| **Full-Text Search (FTS5)** | Library / Reader | `LibraryToolbar.tsx`, `ReaderSidebar.tsx` | `SearchService` | `luma-storage`, `luma-search` | SQLite (`books_fts`) | `IMPLEMENTED` | Metadata & indexed text |
| **Notes, Flashcards, Research** | Workspace Sidebar | `NotesWorkspace.tsx`, `StudyFlashcards.tsx`, `ResearchProjectWorkspace.tsx` | `KnowledgeService` | `luma-storage` | SQLite | `IMPLEMENTED` | Local-only |
| **Backup, Restore & Diagnostics** | Settings Modal | `SettingsModal.tsx` | `BackupService`, `DiagnosticsService`, `MaintenanceService` | `luma-storage` | SQLite + ZIP snapshots | `IMPLEMENTED` | Manual local snapshots |
| **Multi-Device Sync** | Sidebar -> Devices | `SyncDeviceCenter.tsx` | None | `luma-sync` (data models only) | None | `INTENTIONALLY_UNAVAILABLE` | No transport/pairing; honest local-only UI |
| **AI / Ollama Integration** | None active | None active | None | `luma-ai` (config/request structs only) | None | `PROTOTYPE` | No runtime LLM/Ollama client wired |
| **Readwise / Zotero / OPDS / Plugins** | Sidebar -> Plugins | `IntegrationsPluginsView.tsx` | None | None | None | `INTENTIONALLY_UNAVAILABLE` | Honest unavailable UI; zero external calls |
| **Auto-Updater** | None | None | None | `tauri.conf.json` (no updater plugin) | None | `INTENTIONALLY_UNAVAILABLE` | No updater endpoint or plugin configured |
