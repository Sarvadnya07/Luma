# Practical Persistence Results

| Data Category | Storage Backing Observed | Practical Audit Status | Notes |
| :--- | :--- | :--- | :--- |
| **Library Books (`books`, `book_files`)** | SQLite (`<APP_DATA_DIR>\luma.db`) + `library/` | `PASS` (read on launch) | `list_books` returned `count=2` previously imported PDFs on fresh `tauri dev` launch (`<sample PDF A>`, `<sample PDF B>`). |
| **Annotations, Bookmarks, Progress** | SQLite | `BLOCKED` | Could not interactively create/verify via WebView2 GUI in this runner. |
| **Notes, Flashcards, Research** | SQLite | `BLOCKED` | Could not interactively create/verify via WebView2 GUI in this runner. |
| **Settings & Backups** | SQLite + `backups/` | `BLOCKED` | Could not interactively create/restore via WebView2 GUI in this runner. |
