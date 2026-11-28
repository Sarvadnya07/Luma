# Luma Gate 01–04 Master Audit

**Commit**: `8891864` on `engineering-audit-gate` · **Date**: 2026-09-19 · **Method**: zero-trust, evidence-first, read-only. Live verification: `cargo test --workspace` exit 0 (all suites green); `pnpm -w test` 18 files / 131 tests / 0 failed.

## Executive Verdict

**OVERALL: YELLOW-RED.** Backend and data-integrity spine verified strong (real Rust suite green, no fake data, parser-based sanitizer, WAL+FK+split connections, honest empty/error states). **Not release-ready**: three P1 reader/runtime defects (PDF highlight anchoring, typography persistence, locator navigation) + three P1 accessibility defects, all in the weakest-tested areas. No runtime browser visual verification this session — visual surfaces UNPROVEN.

## Repository Baseline

Branch `engineering-audit-gate`, HEAD `8891864`, clean tree, 531 tracked files. Rust 1.97.1 · Node 26.2.0 · pnpm 11.20.0 · TS 5.6 · React 18.3.1 · Vite 5.4.5 · Tauri 2.0 · pdfjs 6.3.289 · rusqlite 0.32 · ammonia 4.1.4. 8 crates + src-tauri; apps/desktop + 6 packages. Stray tracked root artifacts: `page1/2_rendered.png`, `NUL`, `.freebuff/`, `.zencoder/`.

## Gate 01 — Architecture: YELLOW

**Verified**: acyclic DAG; `luma-core` independent; no Tauri below src-tauri; frontend isolated; enforced layering/WASM/import/no-mock guards; single canonical API; mock unreachable in prod.
**Defects**: G01-01/02/03/07/14 (P2), G01-09/10/11/12/13 (P3). **Missing enforcement**: Tauri escape-hatch, dynamic-import isolation. **Unproven**: luma-sync/ai.

## Gate 02 — Code Quality: YELLOW

**Strengths**: zero unwrap/panic in prod Rust; zero `any`/`@ts-ignore`/prod `console.log`; ammonia allowlist; parser-based path guard; zip-bomb limits; WAL+FK+split conns; transactional migrations; minimal capabilities. **Defects**: P2 ×5, P3 ×7. **Async**: reader race unguarded; PDF lifecycle leak.

## Gate 03 — Frontend/Runtime: RED

**P1**: G03-01 PDF highlight (quote re-derivation); G03-03 typography not persisted; G03-07 locator nav needs rendered search marks. **P2**: stale reader state, no load cancellation, PDF O(n) search. **PASS**: EPUB selection/highlight, scanned-PDF render, import, library, annotations CRUD, no fake data. **Test gaps**: 9 untested behaviors.

## Gate 04 — UI/UX: YELLOW

**P1 (a11y)**: G04-01 dialogs, G04-02 palette keyboard, G04-03 toolbar mouse-only. **P2**: palette fallback, empty Devices, fonts/CSP, `user-select:none`, no reduced-motion. **Runtime visual: UNPROVEN this session.**

## Cross-Gate Contradictions

1. Sanitizer: ARCH-01 doc says blocklist; code is ammonia (landed). Doc STALE.
2. CBR: advertised; never opens. FAIL.
3. localStorage: SOURCE-OF-TRUTH implies none; `tauri.ts:713` + 2 workspaces use it.
4. ADR series: two parallel. DUPLICATION.
5. Perf claims ("<20ms", "7000x", "production ready"): backend-only; UNPROVEN this session.
6. Layering diagram omits real edges.

## DO NOT CHANGE (verified sound)

Modular monolith; acyclic layering (CI-enforced); Book≠BookFile; local-first single-SQLite ownership + WAL; storage-owned persistence; ammonia boundary (default path); `DataServicesUnavailableError` no-fake-data contract; Tauri transport isolation + typed `luma-core` IPC; minimal capabilities; EPUB range-based selection engine.

## DO NOT TRUST (unsupported/contradicted)

"production ready" (6 open P1); "all green"/"complete"; "selection/highlight fixed" (EPUB only — PDF is quote re-derivation); "performance proven"/"<20ms" (backend-only); "secure" as blanket (`unsafe-inline` CSP + dead regex API); "fully dynamic" (localStorage migration contradicts).

## NEXT CRITICAL ACTIONS

- **NEXT P0**: none (no data-loss/security-boundary failure).
- **NEXT P1**: persist typography settings; PDF canonical highlight anchor; locator nav independent of search marks; dialog/palette/toolbar keyboard+focus; reader component + restart-persistence + open-race tests.
- **NEXT P2**: reader lifecycle cleanup; palette fallback; self-host fonts; implement-or-delete CBR/sync/ai; ADR dedup; V2/V3 schema dedup.
