# GATE 01 — ARCHITECTURE AUDIT

**Commit**: `8891864` (`engineering-audit-gate`) · **Method**: read-only static inspection of manifests, source, tests, CI, ADRs + `cargo metadata` + live `cargo test --workspace` (exit 0, all suites green) · **Date**: 2026-09-19

## VERDICT: YELLOW

Structurally sound and enforced where it matters; carries documented governance debt and unmigrated command families.

## 1. Actual Dependency Graph (from manifests, not docs)

```
luma-core (no internal deps)
   ↑           ↑
luma-security  luma-anchor
   ↑
luma-reader
   ↑
luma-storage   ← luma-search (depends on luma-storage)
   ↑
luma-desktop (src-tauri)  [tauri + core/anchor/reader/storage/search/security]

luma-sync, luma-ai → depend on luma-core; NOTHING depends on them (frozen shells)
```

**Verified**: DAG acyclic (manifests + `architecture_boundaries.rs` cycle-detector test); `luma-core` has zero sibling deps; no `tauri` in any `crates/**` source; `luma-reader` does not import `luma-storage`.

**Frontend**: `shared-types` → `design-system` → `ui` → `{library-ui, reader-ui, annotation-ui}` → `apps/desktop`. No reverse edges.

## 2. Rule-by-Rule (§7 of brief)

| Rule | Verdict | Evidence |
|---|---|---|
| Dependency graph acyclic | **PASS** | cycle test `crates/luma-storage/tests/architecture_boundaries.rs:116-149` |
| Domain does not depend on application | **PASS** | `luma-core` manifest; WASM check in CI |
| Persistence owned by storage boundary | **PARTIAL** | Repos in `luma-storage`, but crate hosts 14 application services (conflation codified in `docs/architecture/adrs/ADR-004`); 4+ Tauri command families bypass services (G01-01) |
| UI does not access repositories | **PASS** | Frontend reaches only `LumaApi` |
| Frontend does not import Rust internals | **PASS** | eslint `no-restricted-imports` enforced |
| Lower layers do not import Tauri | **PASS** | grep-clean |
| Tauri does not leak into domain | **PASS** | same |
| Test-only infra not a production dep | **PASS (caveat)** | `dynamicDataFitness.test.ts:42` fails build if production imports `testing/`; caveat: `BrowserIntegrationTransport` is build-time-gated production module |
| Browser bridge isolated | **PARTIAL** | `invoke(` confined to `tauri.ts:146` + tests, but `LibraryView.tsx:488` imports `@tauri-apps/api/event` directly, no guard (G01-02) |
| AI/sync boundaries explicit | **PARTIAL** | clean crates but unwired trait-only stubs (G01-09) |


## 3. Guard Classification

| Guard | Classification |
|---|---|
| Crate layering (`architecture_boundaries.rs`) | **ENFORCED** (CI) |
| WASM compile check (core, anchor) | **ENFORCED** (CI) |
| Collection-boundary fitness test | **ENFORCED** |
| ESLint data/feature import rules | **ENFORCED** |
| No-mock regression (`dynamicDataFitness.test.ts`) | **ENFORCED** |
| Tauri-API escape hatches | **DOCUMENTED ONLY** — no guard |
| Dynamic-import isolation | **DOCUMENTED ONLY** |

## 4. Documentation Contradictions

| Claim | Source A | Source B | Verdict |
|---|---|---|---|
| Sanitizer is regex blocklist | `docs/audits/ARCH-01-ARCHITECTURE-AUDIT.md:137` | `crates/luma-security/src/lib.rs:191-196` uses `ammonia::Builder::default().clean()` | **CONTRADICTION — code is ammonia (ARCH-02 landed); ARCH-01 doc STALE** |
| Layering diagram omits Storage→Reader/Anchor edges | `docs/architecture/ARCHITECTURE-PRINCIPLES.md:44-53` | `crates/luma-storage/Cargo.toml:9-12` | **CONTRADICTION** |
| CBR advertised as supported | `canonical.rs:36`, `detector.rs:200` | CBR never opens (parsed as ZIP) | **DEAD ADVERTISED FEATURE (G01-11)** |
| Two parallel ADR series | `docs/adr/ADR-0001..0025` | `docs/architecture/adrs/ADR-004/005` | **DUPLICATE SERIES** |
| "localStorage not used" | SOURCE-OF-TRUTH | `tauri.ts:713-777` migration + `NotesWorkspace.tsx:34`, `StudyFlashcards.tsx:28` | **CONTRADICTION (G01-07)** |

## 5. Testability / Seams

- One canonical API instance in production: `tauri.ts:783-790` singleton + Proxy; `resetLumaApi()` before each bootstrap branch (`applicationBootstrap.ts:24,34,38`).
- Mock mode not reachable in production: `_call()` → `throw DataServicesUnavailableError` (`tauri.ts:167-186`).
- **G01-12 (P3)**: reader-store DI singleton escape hatch — missing provider silently binds global API (`readerContext.tsx:9,14`; `readerState.ts:673`).
- **G01-14 (P2)**: legacy localStorage migration embedded in IPC client, re-run from feature mounts — wrong layer.

## 6. Reader Pipeline

Canonical path exists (`canonical.rs`) but is **not the sole document path** — open/chapter/page bypass it; three parallel session caches + two capability models (`reader_service.rs:47-49`, `lib.rs:158-193` vs `canonical.rs:67-69`). G01-10, P3.

## 7. Findings

- **G01-01** (P2): 4+ Tauri command families bypass `luma-storage` services.
- **G01-02** (P2): `LibraryView.tsx:488` direct `@tauri-apps/api/event` import, no guard.
- **G01-03** (P2): Rust bridge unauthenticated.
- **G01-07** (P2): localStorage use contradicts docs; migration in IPC client.
- **G01-09** (P3): `luma-sync`/`luma-ai` frozen shells, zero dependents.
- **G01-10** (P3): canonical model not sole document path.
- **G01-11** (P3): CBR advertised but never openable.
- **G01-12** (P3): reader-store singleton escape hatch.
- **G01-13** (P3): layering diagram omits real edges.
- **G01-14** (P2): migration in wrong layer.
