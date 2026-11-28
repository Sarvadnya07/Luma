# 02 — Codebase Capability Inventory

**Total Unique User-Visible Capabilities:** `48`

| ID | Domain | Capability | Impl Status | Verification | Operational Assessment |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `LIB-001` | Library | List and paginate active library books | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-002` | Library | Sort and filter library | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-003` | Library | View book details drawer | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `LIB-004` | Library | Edit book metadata | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `LIB-005` | Library | Set reading status | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-006` | Library | Create and assign collections | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-007` | Library | Assign and remove tags | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-008` | Library | Move book to trash and restore | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `LIB-009` | Library | Permanently delete book and unreferenced files | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `IMP-001` | Import | Pick and import single or multiple files | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `IMP-002` | Import | Pick and import directory | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `IMP-003` | Import | Drag-and-drop file import | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `IMP-004` | Import | Duplicate detection and assessment | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `IMP-005` | Import | Cover extraction and caching | `PARTIAL` | `RUNTIME_PROVEN` | Partially operational |
| `FMT-001` | Document Formats | Open and render EPUB | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-002` | Document Formats | Open and render PDF | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-003` | Document Formats | Open and render TXT | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-004` | Document Formats | Open and render Markdown | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-005` | Document Formats | Open and render HTML | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-006` | Document Formats | Open and render CBZ | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `FMT-007` | Document Formats | Open and render CBR (RAR) | `CONFIG_ONLY` | `UNIT_TESTED` | Nonfunctional |
| `READ-001` | Reader | Chapter, page, and TOC navigation | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `READ-002` | Reader | Save and restore reading progress | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `READ-003` | Reader | Typography, theme, margin, and layout settings | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `READ-004` | Reader | E-Ink reading mode | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `READ-005` | Reader | Fullscreen and reader keyboard shortcuts | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `READ-006` | Reader | Command Palette (`Ctrl+K`) navigation | `COMPLETE` | `UNIT_TESTED` | Automated-only |
| `SRCH-001` | Search | FTS5 library search | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `SRCH-002` | Search | In-document search and locator jump | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `ANN-001` | Annotations | Highlight and annotate text (pointer + keyboard) | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `ANN-002` | Annotations | Edit and delete annotations | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `ANN-003` | Annotations | Global annotation center | `COMPLETE` | `STATICALLY_CONFIRMED` | Implemented, unverified |
| `ANN-004` | Annotations | Create and delete bookmarks | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `KNOW-001` | Knowledge & Study | Notes workspace CRUD | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `KNOW-002` | Knowledge & Study | Study flashcards CRUD and SM-2 review | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `KNOW-003` | Knowledge & Study | Research projects, questions, evidence, and drafts | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `KNOW-004` | Analytics | Reading sessions and intelligence analytics | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `OPS-001` | App Operations | Application settings persistence | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `OPS-002` | App Operations | Backup creation, inspection, and restore | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `OPS-003` | App Operations | Maintenance and startup FS reconciliation | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `OPS-004` | App Operations | System diagnostics report | `COMPLETE` | `INTEGRATION_TESTED` | Verified operational |
| `AI-001` | AI | Local AI / Ollama summarization | `STUB` | `UNIT_TESTED` | Nonfunctional |
| `SYNC-001` | Sync | Multi-device synchronization | `CONFIG_ONLY` | `UNIT_TESTED` | Nonfunctional |
| `INT-001` | Integrations | Readwise, Zotero, and OPDS connectors | `PLANNED` | `UNTESTED` | Planned |
| `INT-002` | Integrations | Third-party plugin runtime | `PLANNED` | `UNTESTED` | Planned |
| `INT-003` | Integrations | Dictionary, translation, and text-to-speech | `PLANNED` | `UNTESTED` | Planned |
| `UPD-001` | Updater | Application auto-updater | `PLANNED` | `UNTESTED` | Planned |
| `A11Y-001` | Accessibility | Modal focus trap, keyboard nav, and ARIA semantics | `COMPLETE` | `UNIT_TESTED` | Automated-only |
