# GATE 03 — FRONTEND / RUNTIME / DATA-FLOW CORRECTNESS AUDIT

**Commit**: `8891864` · **Method**: read-only static trace of bootstrap, API, stores, reader pipeline, selection/highlight/search, persistence; live `cargo test --workspace` (green) · **Date**: 2026-09-19

## VERDICT: RED

The data-integrity spine is genuinely solid (single API, no fake data, Rust-side sanitization, EPUB range-based anchoring, honest empty/error states). But three P1 defects sit exactly where tests are weakest: PDF highlight anchoring, reader typography persistence, and locator navigation.

## Frontend Architecture

- Bootstrap single-canonical — **PASS** (`main.tsx:19-32`, `applicationBootstrap.ts:19-40`, `tauri.ts:783-810`).
- Mock mode not reachable in production — **PASS** (`tauri.ts:167-186` → `DataServicesUnavailableError`).
- One intended reader store — **PASS (caveat)**: provider/singleton escape hatch (`readerContext.tsx`, G01-12).
- No router; route/state by-store only — **P2**: navigation state dies on reader open/close and restart; library filters, section, scroll not persisted.

## Data Flow

Library: DB → `list_books` → `LumaApi.listBooks()` → `useState` → `renderContent` → `BookCard`/`BookTable`. Book open: click → `openBook` → API → Tauri → `ReaderService` → route → `ReaderView` → format reader. Confirmed all boundaries.

## Selection (CRITICAL)

- **EPUB**: real DOM Range → canonical DocumentRange (`highlightEngine.ts:343` `serializeRangeToDocumentRange`). Grapheme/whitespace-resilient, non-destructive injection, cross-node spanning. **PASS — strongest area.**
- **PDF**: **G03-01 (P1)** — highlights are pure quote-string re-derivations; no canonical anchor; wrong-occurrence risk.

## EPUB

Spine navigation, TOC, chapter load from Rust (extracted XHTML). Sanitization on insert confirmed. Fonts/images/CSS handled. Chapter navigation verified. **PASS.**

## PDF

- Canvas render + text layer; visual rendering does not depend on text extraction (scanned PDF still visible). **PASS.**
- **G03-02 (P2)**: PDF search is O(all-pages) per keystroke client-side; no error surface when PDF.js bytes fail.

## Reader Lifecycle / Typography

- **G03-03 (P1)**: Reader typography settings never persisted — reset every launch.
- **G03-04 (P2)**: Stale reader state across openBook/closeReader (previous book's chapter can flash).
- **G03-05 (P2)**: No cancellation/sequence guard on chapter/page loads → out-of-order landings.
- **G03-06 (P2/P3)**: `layoutMode`/`twoColumn` dead settings; lineHeight defaults disagree (1.7/1.8/1.5).
- **G02-13** (P2): PDF.js document never destroyed on unmount (lifecycle leak).

## Highlight

EPUB highlights originate from logical Range (`highlightEngine.ts`). PDF highlights do not (G03-01). Multi-line rendering via `getClientRects()` verified in EPUB path.

## Search

FTS5 in Rust; snippet; navigation. **G03-07 (P1)**: `scrollToLocator` char-offset resolution requires rendered search marks; bookmark/annotation/search jumps silently no-op at sub-chapter level.

## Annotations

Create/save/load/edit/delete/reopen all backed by Rust repos. No demo records. EPUB anchor via canonical range. **PASS for EPUB; PARTIAL for PDF (G03-01).**

## Persistence

Reading progress persists (runtime matrix test 7). **G03-08 (UNPROVEN)**: No test spans store recreation for restart persistence of reading position.

## Test Quality

**WEAK EVIDENCE** (can pass while production broken):
1. `pdf-pipeline.test.ts` — engine-adjacent logic on synthetic DOM; no reader view rendered.
2. `txt-pipeline.test.ts` — same pattern.
3. All reader-harness tests bypass `EpubReaderView`/`PdfReaderView` React wiring.
4. Canvas never tested (PDF.js render integration unguarded).
5. `window.confirm` flows untested.

**NO test at all**: corrupt/truncated import E2E; delete→trash→restore→permanent-delete UI round-trip; restart persistence of reading progress; concurrent/stale chapter & page responses (race untested and unhandled); PDF lifecycle/zoom+highlight recompute; settings survival; search jump-to-locator without active marks; command palette keyboard interaction.

## Summary

P0: 0 · P1: 3 (G03-01 PDF highlight anchor, G03-03 typography persistence, G03-07 locator navigation) · P2: 5 · Test gaps: 9 untested behaviors
