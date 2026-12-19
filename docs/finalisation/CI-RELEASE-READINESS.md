# Phase 7 — CI and Release Readiness

**Date:** 2026-12-19  
**Branch:** `archive/luma-development-dec-2026` (932162b)

---

## 1. CI Workflow Configuration

**File:** `.github/workflows/ci.yml`

### Jobs

| Job | Runner | Purpose |
|-----|--------|---------|
| `rust-checks` | ubuntu-latest, windows-latest, macos-latest | Rust format, clippy, tests, dependency policy, WASM |
| `frontend-checks` | ubuntu-latest | pnpm install, typecheck, test, lint, build |

### Current CI status: FAILING

All CI runs #40-59 have failed. Root cause: Clippy Linter failure on ubuntu-latest causes downstream steps (tests, dependency policy, WASM) to be skipped.

---

## 2. Local Verification vs CI

### Verified locally

| Check | Local Result |
|-------|-------------|
| `cargo fmt --check` | Pass |
| `cargo clippy --workspace --all-targets -- -D warnings` | 0 errors (fixed clone_on_copy) |
| `cargo test --workspace` | ~84 tests pass |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | 82 tests pass (17 files) |
| `pnpm build` | 1638 modules build |

### CI status

| Check | CI Status |
|-------|-----------|
| Rust fmt/clippy/tests | Historically failing (Clippy) |
| Frontend checks | Not yet run on this commit |
| Dependency Policy | Skipped (Clippy failed first) |
| Windows/macOS | Cancelled (Ubuntu fails first) |

---

## 3. The Cargo-Deny Issue

### `main` branch deny.toml (outdated)

```toml
[licenses]
unknown = "deny"  # Deprecated in cargo-deny 0.16+
allow = ["MIT", "Apache-2.0"]
```

### `engineering-audit-gate` deny.toml (fixed)

```toml
[licenses]
allow = ["MIT", "Apache-2.0", "MPL-2.0", "ISC", "Zlib", "Unicode-3.0"]
[advisories]
version = 2
```

**Assessment:** Cargo-deny failure is secondary to Clippy. If Clippy passes, Dependency Policy likely passes with fixed deny.toml. But `main` has outdated config.

---

## 4. Windows/macOS CI Cancellation

CI matrix lacks `fail-fast: false`. When Ubuntu fails (Clippy), Windows and macOS jobs are cancelled. This is cascade cancellation, not genuine failure.

---

## 5. Release Readiness

| Criterion | Status |
|-----------|--------|
| Rust tests pass locally | VERIFIED |
| Rust clippy passes locally | VERIFIED (after fix) |
| Frontend tests pass locally | VERIFIED |
| Frontend build passes locally | VERIFIED |
| CI green on GitHub | NOT VERIFIED (historically failing) |
| Cross-platform CI | NOT VERIFIED (cancelled) |

---

*End of Phase 7.*
