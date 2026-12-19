# Practical Workflow Results

| Scenario ID | Journey / Workflow | Practical Result | Observed Runtime Evidence |
| :--- | :--- | :--- | :--- |
| `RT-001-LAUNCH` | Phase A — Launch Real Tauri Desktop App | `PASS` | `pnpm --filter @luma/desktop exec tauri dev` compiled in `2.78s`, launched `luma-desktop.exe` (PID `22644`), initialized `LumaAppContext` and Event Bridge, and WebView2 mounted React. |
| `RT-002-LIBRARY` | Journey 01 — First Launch & Library (`LIB-001`) | `PARTIAL` | Initial `list_books` returned `count=2` real PDFs from SQLite with no mock books; interactive view switching, sorting, filtering, search, and details drawer are `BLOCKED` by headless WindowStation. |
| `RT-003-IMPORT` | Journey 02 — Real Book Import (`IMP-001`–`005`) | `BLOCKED` | Interactive file picker / import flow not driven in this session (`IMP-005` cover extraction ran on startup and failed to extract covers from both PDFs -> `PARTIAL`). |
| `RT-004-OPEN-EPUB` | Journey 03 — Real EPUB Reading | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-005-OPEN-PDF` | Journey 04 — Real PDF Reading | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-006-ANNOTATION` | Journey 05 — Annotation Persistence | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-007-SEARCH` | Journey 06 — Search | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-008-NOTES` | Journey 07 — Notes & Knowledge | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-008B-FLASHCARDS` | Journey 08 — Flashcards & Study | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-009-BACKUP` | Journey 09 — Backup & Restore | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
| `RT-010-RESTART` | Journey 10 — Settings & Restart | `BLOCKED` | Interactive WebView2 UI driving unavailable in runner WindowStation. |
