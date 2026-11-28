# GATE 02 — CODE QUALITY / ENGINEERING CORRECTNESS AUDIT

**Commit**: `8891864` · **Method**: read-only static scan (Rust + TS), error-path trace, IPC contract diff, schema review, fake-data sweep, security boundary inspection · **Date**: 2026-09-19

## VERDICT: YELLOW

Strong hygiene (zero unwrap/panic in production Rust, zero `any` in `tauri.ts`, zero `@ts-ignore`, zero production `console.log`, parser-based sanitizer). Remaining findings are P2/P3, concentrated in lifecycle cleanup, error surface, and schema duplication.

## A. Static Defect Inventory

- **Rust production**: 0 `unwrap()`/`expect()`/`panic!()` outside `#[cfg(test)]`. All occurrences are test code. Excellent.
- **Rust**: 0 `unreachable!()`. No real `TODO`/`FIXME` (22 "TODO" hits are all substring matches like `serializeRangeToDocumentRange`).
- **TypeScript**: 1 justified `@ts-expect-error` (`EpubReaderView.tsx:296`, CSS var); 0 `: any` in `tauri.ts`; 0 `@ts-ignore`; 0 production `console.log`.

## B. Error Handling

Errors generally propagate through `BackendError` to the user. Findings:
- **G02-01 (P2)**: Notes delete error swallowed after `console.error` — `NotesWorkspace.tsx:127`.
- **G02-02 (P2)**: `onDomainEvent` no-op on failure — event loss invisible (`tauri.ts`).
- **G02-03 (P2)**: FTS5 `BookId` parse failure silently skipped — `search_service.rs:86`.
- Backup restore ignores per-item insert failures (`let _ = repo.insert`) — accepted best-effort, flagged for surfacing failed-item counts.

## C. IPC / Type Contract

- Shared `luma-core` types = compile-time contract; drift is a typecheck failure, not runtime. Strong.
- **G02-04 (P3)**: Command names stringly-typed — a rename compiles clean, fails at runtime (known debt CQ-01).
- **G02-05 (P3)**: Bulk payload IDs not validated at command layer (validated in service layer) — `library.rs:62-77`.

## D. Database

- WAL + `busy_timeout=5000` + split writer/`query_only` reader connections — verified in `db.rs`.
- FK cascades, `tags.name` UNIQUE, `uq_book_files_sha256` UNIQUE — tested.
- Migrations versioned, transactional, additive.
- **G02-06 (P2)**: V2/V3 schema duplication (settings, backup_records, background_jobs defined in both) — `migrations.rs:171-272` vs `274-313`.
- **G02-07 (P3)**: Disk files orphaned when book permanently deleted with `deleteFiles=false` — `delete_book_permanently`.
- **G02-08 (P3)**: No downgrade-compatibility policy/test.

## E. Fake-Data Sweep

No production fake data found. `DataServicesUnavailableError` replaces the former silent mock. Test fixtures confined to `src/testing/` (lint-enforced). All mock/sample/placeholder occurrences classified as LEGITIMATE TEST DATA or LEGITIMATE PRODUCT DATA. **PASS.**

## F. Security

- Sanitizer: `sanitize_untrusted_html()` = `ammonia::Builder::default().generic_attributes(hashset!["lang","title","id","class"]).clean(&strip_document_wrappers(input)).to_string()` (`lib.rs:191-196`). **Parser-based allowlist. PASS.** (`sanitize_untrusted_html_with_config` regex version is dead public API used only in its own test — G02-09 P3.)
- Path traversal: parser-based via `Path::components()` — rejects `..`, absolute, rooted. PASS.
- Zip-bomb guards: 500MB / 100k entries / 100:1 ratio. PASS.
- All `dangerouslySetInnerHTML` sites (`EpubReaderView.tsx:306`, `EInkReaderView.tsx:91`) receive ammonia-sanitized Rust output. PASS.
- **G02-10 (P3)**: CSP `'unsafe-inline'` weakens XSS defense (`tauri.conf.json:26`).
- **G02-11 (P3)**: `img-src https:` allows external image requests; Google Fonts loaded from CDN (`index.html:7-9`) — blocked by CSP in packaged app → typography dev/prod divergence.
- Capabilities minimal: `core:default` only. PASS.

## G. Async / Resource Lifecycle

- **G02-12 (P2)**: `setTimeout` without cleanup on unmount — `EpubReaderView.tsx:87-89` (stale timer, no leak).
- **G02-13 (P2)**: PDF.js `loadingTask`/`pdfDoc` never destroyed on unmount.
- Event listeners / object URLs otherwise have cleanup. No `new Worker` in production.

## Summary

P0: 0 · P1: 0 · P2: 5 (G02-01,02,03,06,12,13) · P3: 7 (G02-04,05,07,08,09,10,11)
