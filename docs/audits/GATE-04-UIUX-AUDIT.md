# GATE 04 — UI / UX / ACCESSIBILITY / INTERACTION AUDIT

**Commit**: `8891864` · **Method**: read-only static inspection of screens, states, interactions, a11y semantics, visual consistency; runtime visual claims marked UNPROVEN where not observed in this session · **Date**: 2026-09-19

## VERDICT: YELLOW

Honest empty/error states and no fake content; real defects are concentrated in dialog/palette accessibility and a few dead/placeholder screens. No runtime browser visual verification was performed in this session — those surfaces are marked UNPROVEN.

## UI State Matrix

Screens handle INITIAL/LOADING/SUCCESS/EMPTY/ERROR. Partial-load isolation present (metadata/analytics failures don't block book grid; only `list_books` failure gates main content). No infinite loading observed statically. **PASS (static); runtime VISUALLY-VERIFIED: UNPROVEN this session.**

## Interaction Audit

Most controls wired to real effects. Findings:
- **G04-01 (P1 a11y)**: SettingsModal & CommandPaletteModal lack dialog semantics (no focus trap / `aria-modal` / Escape handling).
- **G04-02 (P1 a11y)**: Command palette keyboard nav advertised but unimplemented (would fail if a test were written).
- **G04-03 (P1 a11y)**: Selection toolbar mouse-only — no keyboard path to highlight/note.
- **G04-04 (P2)**: Command palette `|| books[0]` fallback (`LibraryView.tsx:1095`) — opens wrong book if id not found.
- **G04-05 (P2)**: Devices screen is an empty shell (`devices={[]}`).

## Accessibility

- Keyboard navigation, focus order, focus visibility: partial; dialog containment broken (G04-01).
- ARIA on icon-only buttons: present in library components (`BookCard` overlay button `aria-label`).
- **G04-06 (P2)**: Chrome `user-select: none` on interactive chrome.
- **G04-07 (P2)**: No `prefers-reduced-motion` handling.
- Contrast: theme tokens present; not contrast-audited at runtime (UNPROVEN).

## Visual Consistency

- **G04-08 (P2)**: Google Fonts CDN blocked by CSP in packaged app → typography dev/prod divergence (design system relies on Lora/Playfair Display/Plus Jakarta Sans).
- Absolute-positioned PDF highlight overlays recompute on zoom — **UNPROVEN** at runtime this session.
- Hardcoded pixel dims present in reader chrome; resize reflow is UNPROVEN (no browser run).

## Reader Visual Forensics

- EPUB text/paragraphs/headings/lists/quotes/links/footnotes: structure verified statically; rendering via ammonia-sanitized HTML. Visual alignment: **UNPROVEN** (no browser run this session).
- PDF canvas/text-layer/selection/highlight visual correspondence: **UNPROVEN** (no browser run this session); prior `docs/reader-recovery/runtime-artifacts/*` are historical, not re-verified here.

## Summary

P0: 0 · P1: 3 (G04-01, G04-02, G04-03 — all accessibility) · P2: 5 · Runtime visual surfaces: UNPROVEN this session
