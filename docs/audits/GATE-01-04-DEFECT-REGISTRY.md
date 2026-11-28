# GATE 01–04 DEFECT REGISTRY

Commit `8891864` · 2026-09-19 · Status: OPEN unless noted.

---

### G03-01 — PDF highlights are quote-string re-derivations (no canonical anchor)
- **Gate**: 03 · **Category**: Reader/Highlight · **Severity**: **P1**
- **File**: `apps/desktop/src/features/reader/` (PDF path) · **Function/component**: PdfReaderView highlight creation
- **Symptom**: PDF highlight re-derived from quote string; no canonical anchor → wrong-occurrence risk.
- **Expected**: highlight originates from logical Range. **Actual**: quote re-derivation.
- **Root cause**: PDF path never implemented canonical anchor (unlike EPUB `highlightEngine.ts`).
- **Evidence**: Gate 03/04 agent static trace (C2). **Evidence level**: STATIC-INSPECTED.
- **Fix**: implement canonical anchor for PDF parity with EPUB. **Regression/Runtime/Visual test required**: yes/yes/yes. **Status**: OPEN.

### G03-03 — Reader typography settings never persisted
- **Gate**: 03 · **Category**: Reader/Settings · **Severity**: **P1**
- **File**: reader settings state / persistence · **Symptom**: font size/family/line-height/margins reset every launch.
- **Expected**: settings persist and restore on reopen. **Actual**: reset each launch.
- **Evidence**: Gate 03/04 agent (F2). **Evidence level**: STATIC-INSPECTED.
- **Fix**: persist typography settings via settings service. **Regression/Persistence test required**: yes/yes. **Status**: OPEN.

### G03-07 — Locator navigation requires rendered search marks
- **Gate**: 03 · **Category**: Search/Navigation · **Severity**: **P1**
- **Function**: `scrollToLocator` · **Symptom**: bookmark/annotation/search jumps silently no-op at sub-chapter level.
- **Evidence**: Gate 03/04 agent (D/G). **Evidence level**: STATIC-INSPECTED.
- **Fix**: resolve locator independent of active search marks. **Regression/Runtime test required**: yes/yes. **Status**: OPEN.

### G04-01 — SettingsModal & CommandPaletteModal lack dialog semantics
- **Gate**: 04 · **Category**: Accessibility · **Severity**: **P1**
- **Symptom**: no focus trap / `aria-modal` / Escape handling. **Evidence**: Gate 03/04 (I-1). STATIC-INSPECTED. **Status**: OPEN.

### G04-02 — Command palette keyboard nav unimplemented
- **Gate**: 04 · **Category**: Accessibility · **Severity**: **P1**
- **Symptom**: advertised keyboard nav not implemented. **Evidence**: Gate 03/04 (I-2). **Status**: OPEN.

### G04-03 — Selection toolbar mouse-only
- **Gate**: 04 · **Category**: Accessibility · **Severity**: **P1**
- **Symptom**: no keyboard path to highlight/note. **Evidence**: Gate 03/04 (I-3). **Status**: OPEN.

---

## P2 Defects

### G01-01 — 4+ Tauri command families bypass luma-storage services
Gate 01 · P2 · `src-tauri/commands/*` · services layer bypassed. OPEN.

### G01-02 — `LibraryView.tsx:488` direct `@tauri-apps/api/event` import
Gate 01 · P2 · bypasses transport isolation; no guard. OPEN.

### G02-01 — Notes delete error swallowed
Gate 02 · P2 · `NotesWorkspace.tsx:127` · `console.error` only, no user surface. OPEN.

### G02-06 — V2/V3 schema duplication
Gate 02 · P2 · `migrations.rs:171-272` vs `274-313` · settings/backup_records/background_jobs defined twice. OPEN.

### G02-12 — setTimeout without cleanup
Gate 02 · P2 · `EpubReaderView.tsx:87-89` · stale timer on unmount. OPEN.

### G02-13 — PDF.js document never destroyed on unmount
Gate 02/03 · P2 · `PdfPageCanvas.tsx` · `loadingTask`/`pdfDoc` leak. OPEN.

### G03-02 — PDF search O(all-pages) per keystroke
Gate 03 · P2 · client-side, no error surface on PDF.js byte failure. OPEN.

### G03-04 — Stale reader state across open/close
Gate 03 · P2 · previous book's chapter can flash. OPEN.

### G03-05 — No cancellation/sequence guard on chapter/page loads
Gate 03 · P2 · out-of-order landings; OPEN A→OPEN B race untested/unhandled. OPEN.

### G04-04 — Command palette `|| books[0]` fallback
Gate 04 · P2 · `LibraryView.tsx:1095` · opens wrong book on unknown id. OPEN.

### G04-08 — Google Fonts CDN blocked by CSP in packaged app
Gate 04 · P2 · `index.html:7-9` + `tauri.conf.json:26` · typography dev/prod divergence. OPEN.

---

## P3 Defects (selected)

- **G01-09** luma-sync/luma-ai frozen shells, zero dependents.
- **G01-10** canonical model not sole document path; duplicate caches.
- **G01-11** CBR advertised but never openable.
- **G01-12** reader-store singleton escape hatch.
- **G02-04** command names stringly-typed (rename compiles clean, fails runtime).
- **G02-09** `sanitize_untrusted_html_with_config` regex version dead public API.
- **G02-10** CSP `'unsafe-inline'`.
- **G02-11** `img-src https:` allows external images.
- **G03-06** `layoutMode`/`twoColumn` dead settings; lineHeight defaults disagree.
- **G04-06** chrome `user-select: none`; **G04-07** no `prefers-reduced-motion`.
- **G04-05** Devices screen empty shell.

**Totals**: P0=0, P1=6, P2=11, P3=11.
