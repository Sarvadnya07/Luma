# LUMA RC-03 — Changelog

- **Added** `useModalFocusTrap` hook in `packages/ui/src/index.tsx` for modal focus entry, Tab/Shift+Tab containment, Escape dismissal, and focus restoration.
- **Updated** `apps/desktop/src/features/settings/SettingsModal.tsx`, `CollectionModal.tsx`, `DuplicateReviewModal.tsx`, and `MetadataEditModal.tsx` with `useModalFocusTrap`, dialog/tab ARIA semantics, and accessible close controls.
- **Updated** `apps/desktop/src/features/palette/CommandPaletteModal.tsx` with full keyboard navigation (`ArrowDown`, `ArrowUp`, `Home`, `End`, `Enter`, `Escape`), flat index tracking, combobox/listbox semantics, and live result announcements.
- **Updated** `apps/desktop/src/features/reader/TextSelectionToolbar.tsx`, `EpubReaderView.tsx`, and `PdfReaderView.tsx` for keyboard-originated text selection, roving toolbar focus, accessible labels, and safe selection preservation.
- **Updated** `apps/desktop/src/features/devices/SyncDeviceCenter.tsx` to render an honest local-only unavailable state when network sync is unimplemented.
- **Updated** `packages/library-ui/src/index.tsx` (`BookTable`) for keyboard-focusable rows with `Enter`/`Space` activation and `scope="col"` headers.
- **Updated** `apps/desktop/src/features/workspace/NotesWorkspace.tsx`, `ResearchProjectWorkspace.tsx`, and `StudyFlashcards.tsx` with `role="alert"` error banners and accessible form labeling.
- **Added** `apps/desktop/src/lib/__tests__/rc03Accessibility.test.tsx` and `docs/audits/RC-03-*.md`.
