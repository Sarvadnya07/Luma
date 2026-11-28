# LUMA RC-03 — Defect Registry

| Defect ID | Severity | Classification | Summary | Fix / Resolution | Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **RC03-DLG-01** | **P0** | **Implemented** | `SettingsModal` lacked `role="dialog"`, `aria-modal`, tab semantics, and focus trap/restoration | `SettingsModal.tsx`, `packages/ui/src/index.tsx` (`useModalFocusTrap`) | `rc03Accessibility.test.tsx` |
| **RC03-DLG-02** | **P0** | **Implemented** | `CollectionModal`, `DuplicateReviewModal`, `MetadataEditModal` lacked Tab containment and focus restoration | `CollectionModal.tsx`, `DuplicateReviewModal.tsx`, `MetadataEditModal.tsx` | `tsc`, `eslint`, `vite build` |
| **RC03-CMD-01** | **P0** | **Implemented** | `CommandPaletteModal` lacked `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter` and had per-group index mismatch | `CommandPaletteModal.tsx` | `rc03Accessibility.test.tsx` |
| **RC03-SEL-01** | **P0** | **Implemented** | `TextSelectionToolbar` was mouse-only (`onMouseUp`) with unlabelled icon buttons and no keyboard navigation | `TextSelectionToolbar.tsx`, `EpubReaderView.tsx`, `PdfReaderView.tsx` | `rc03Accessibility.test.tsx` |
| **RC03-DEV-01** | **P1** | **Intentionally Unavailable** | `SyncDeviceCenter` showed misleading `Sync All` and "Connect a device" copy despite stubbed `luma-sync` | Honest local-only unavailable state in `SyncDeviceCenter.tsx` | `rc03Accessibility.test.tsx` |
| **RC03-LIB-01** | **P1** | **Implemented** | `BookTable` rows were mouse-only `<tr>` click targets without `tabIndex` or `Enter`/`Space` support | `packages/library-ui/src/index.tsx` | `rc03Accessibility.test.tsx` |
| **RC03-WRK-01** | **P1** | **Implemented** | Workspace error banners in Research/Flashcards lacked `role="alert"` and Notes title input lacked `aria-label` | `ResearchProjectWorkspace.tsx`, `StudyFlashcards.tsx`, `NotesWorkspace.tsx` | `eslint`, `tsc`, `vite build` |
| **RC03-RUNTIME-01** | **P2** | **Unproven (Live GUI)** | Full live Tauri WebView2 visual/screen-reader walkthrough not executed in headless CLI environment | Verified in JSDOM + Vitest + production Vite build | `vitest`, `vite build` |
