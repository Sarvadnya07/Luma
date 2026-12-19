# Phase 0 — Safety and Forensic Baseline (Updated)

**Date:** 2026-12-19  
**Agent:** Buffy (Freebuff coding agent)  
**Repository:** https://github.com/Sarvadnya07/Luma  
**Local path:** `C:\Users\ASUS\Desktop\01_STUDY_AND_DEVELOPMENT\STUDY\DEVELOPMENT\PROJECTS\Luma`

---

## 1. Working Directory

```
pwd: /c/Users/ASUS/Desktop/01_STUDY_AND_DEVELOPMENT/STUDY/DEVELOPMENT/PROJECTS/Luma
```

Confirmed. The agent is operating inside the Luma repository root.

---

## 2. Git Status

```
git status --short --branch
## main...origin/main
```

- **Current branch:** `main` (at time of baseline capture)
- **Tracking:** `origin/main`
- **Working tree:** clean (no modified or untracked files)
- **Staged changes:** none
- **Unstaged changes:** none

---

## 3. Branches

### Local branches

| Branch | HEAD | Upstream | Ahead/Behind | Purpose |
|--------|------|----------|--------------|---------|
| `main` | `eef350b` | `origin/main` | in sync | Primary development branch |
| `engineering-audit-gate` | `8891864` | `origin/engineering-audit-gate` | 16 ahead, 1 behind | PR #1 head; CI remediation branch |
| `archive/luma-development-dec-2026` | `a70cd11` | `origin/archive/luma-development-dec-2026` | pushed | Local archive branch with preserved work |
| `agents/ps-c-users-asus-desktop-study-projects-luma` | `19dd58e` | `origin/agents/...` | needs verification | Worktree branch; dark mode feature |

### Remote branches

- `origin/main` → `eef350b`
- `origin/engineering-audit-gate` → `8891864`
- `origin/agents/ps-c-users-asus-desktop-study-projects-luma` → `19dd58e`
- `origin/archive/luma-development-dec-2026` → `a70cd11` (**newly pushed**)
- `origin/HEAD` → `origin/main`

---

## 4. Recent Commit Graph

```
*-.   82697a6 (refs/stash) On archive/luma-development-dec-2026: Freebuff: before switching to main (63a2f10e)
|\\ \\  \
| | * e08f927 untracked files on archive/luma-development-dec-2026: eef350b
| * 15d295e index on archive/luma-development-dec-2026: eef350b
* eef350b (HEAD -> main, origin/main, origin/HEAD) feat(audits): Add comprehensive documentation for RC-01 and RC-02...
|
* a70cd11 (HEAD -> archive/luma-development-dec-2026, origin/archive/luma-development-dec-2026) archive: preserve Luma development snapshot
|
* eef350b (same as main)
|
| * 8891864 (origin/engineering-audit-gate, engineering-audit-gate) fix(ci): allow permissive licenses present in the real dependency tree
| * ... (15 more commits on engineering-audit-gate)
|/
* 6f77c82 feat: add backup service, security crate, epub highlight engine, and storage test suites
* ... (earlier history)
```

Key observations:
- `main` and `archive/luma-development-dec-2026` were at the **same commit** (`eef350b`) before archival.
- `archive/luma-development-dec-2026` now has **one additional commit** (`a70cd11`) preserving the stashed work.
- `engineering-audit-gate` is **16 commits ahead** of `main`, **1 behind**.
- A stash existed on `archive/luma-development-dec-2026` (now applied and committed).
- The stash contained 35 files with significant changes — now preserved.

---

## 5. Remote Configuration

```
origin  https://github.com/Sarvadnya07/Luma.git (fetch)
origin  https://github.com/Sarvadnya07/Luma.git (push)
```

- **Repository:** `Sarvadnya07/Luma`
- **Visibility:** Not directly queried; assume public based on context.
- **Fetch URL:** `https://github.com/Sarvadnya07/Luma.git`
- **Push URL:** `https://github.com/Sarvadnya07/Luma.git`

---

## 6. Changed Files

- **Working tree diff:** empty (clean)
- **Staged diff:** empty (clean)
- **Untracked files (exclude-standard):** none

The repository is in a clean state on `archive/luma-development-dec-2026`.

---

## 7. Ignored Files and Directories

```
git status --ignored --short
!! .freebuff/.gitignore
!! .freebuff/bridge.log
!! .freebuff/bridge.log.err
!! .freebuff/preview-cfb9dfe6-325e-4747-8889-91ceb16fbe84.log
!! .freebuff/preview-cfb9dfe6-325e-4747-8889-91ceb16fbe84.log.err
!! .freebuff/vite-dev.log
!! .freebuff/vite-dev.pid
!! apps/desktop/dist/
!! apps/desktop/node_modules/
!! apps/desktop/src-tauri/data/
!! bridge-runtime.log
!! data/
!! node_modules/
!! packages/*/node_modules/
!! reports/
!! target-bridge-validation/
!! target/
```

### Critical ignored paths

| Path | Size | Classification |
|------|------|----------------|
| `target/` | **28 GB** | Rust/Cargo build cache — eligible for deletion after backup verification |
| `node_modules/` | 284 MB | pnpm dependencies — reproducible via `pnpm install` |
| `apps/desktop/dist/` | 3.4 MB | Frontend build output — reproducible via `pnpm build` |
| `apps/desktop/node_modules/` | (in node_modules) | Sub-package dependencies |
| `data/` | unknown | Local application data — **must preserve** (user libraries) |
| `reports/` | unknown | Test reports — reproducible |
| `.freebuff/` | ~42 KB total | Agent session logs — contains machine paths, not secrets |

---

## 8. Worktrees

```
git worktree list
C:/Users/ASUS/Desktop/01_STUDY_AND_DEVELOPMENT/STUDY/DEVELOPMENT/PROJECTS/Luma  a70cd11 [archive/luma-development-dec-2026]
C:/Users/ASUS/Desktop/STUDY/PROJECTS/Luma.worktrees/ps-c-users-asus-desktop-study-projects-luma  19dd58e [agents/...] prunable
```

- **Main worktree:** `C:\Users\ASUS\Desktop\...\Luma` on `archive/luma-development-dec-2026`
- **Secondary worktree:** `C:\Users\ASUS\Desktop\STUDY\PROJECTS\Luma.worktrees\...` on `agents/ps-c-users-asus-desktop-study-projects-luma`
  - Marked as **prunable** — may be a stale worktree
  - Contains the dark mode feature branch

---

## 9. Size Measurements

| Item | Measured Size | Previous Claim | Notes |
|------|---------------|----------------|-------|
| `target/` | **28 GB** | ~30.51 GB | Rust/Cargo build artifacts |
| `.git/` | 8.2 MB | — | Full Git object store |
| Packed history (`size-pack`) | 6.27 MB | ~6.27 MB | Matches previous measurement |
| Loose objects (`size`) | 599.30 KiB | — | Minimal loose objects |
| `node_modules/` | 284 MB | — | pnpm dependency tree |
| `apps/desktop/dist/` | 3.4 MB | — | Frontend build output |
| **Total measurable build artifacts** | **~28.3 GB** | ~30.51 GB | Excludes `data/` and hidden files |

**Note:** The 28 GB measurement is lower than the previously reported 30.51 GB. This may be due to incremental build changes or different measurement methodology.

---

## 10. `.gitignore` Review

Key entries:
- `target/`, `**/target/` — Rust build cache
- `node_modules/`, `**/node_modules/` — Node dependencies
- `dist/`, `**/dist/` — Build outputs
- `data/`, `**/data/` — **User data (preserve)**
- `*.sqlite`, `*.db` — Databases
- `.env`, `.env.*` — Environment files
- `.freebuff/` — Agent working directory
- `reports/` — Test reports
- **`Cargo.lock`** — **REMOVED from ignore list** (now tracked for reproducible builds)

**Change:** `Cargo.lock` was removed from `.gitignore` during Phase 1 to allow tracking the lockfile that was part of the stashed work.

---

## 11. Security and Privacy Indicators

### `.freebuff/` directory contents

| File | Size | Contents |
|------|------|----------|
| `.freebuff/bridge.log` | 105 B | `LUMA_BROWSER_BRIDGE_URL=http://127.0.0.1:4407`, `LUMA_BROWSER_BOOK_ID=book_01a0b7144f547ca08b1e0ba3718d87d4` |
| `.freebuff/bridge.log.err` | 329 B | **Contains machine paths:** `C:\Users\ASUS\Desktop\STUDY\PROJECTS\Luma\...`, `C:\Users\ASUS\AppData\Local\Temp\luma-browser-reader-4004\...` |
| `.freebuff/preview-*.log` | 1,653 B | Vite dev server logs, HMR updates |
| `.freebuff/preview-*.log.err` | 4,929 B | **Contains machine paths:** `C:/Users/ASUS/Desktop/STUDY/PROJECTS/Luma/...` |
| `.freebuff/vite-dev.log` | 33,205 B | **Contains machine paths and source code snippets** with personal path `C:/Users/ASUS/...` |
| `.freebuff/vite-dev.pid` | 4 B | Process ID |
| `.freebuff/project-id` | 37 B | UUID: `f009518c-b2ca-49b5-b02d-497841f5a839` |

### Privacy findings

1. **No secrets detected** — grep for API keys, tokens, passwords, private keys returned no results.
2. **Machine-specific paths present** — `C:\Users\ASUS\...` appears in `.freebuff/bridge.log.err`, `.freebuff/preview-*.log.err`, and `.freebuff/vite-dev.log`.
3. **No `.freebuff/run.md` exists** — the file referenced in the prompt does not exist in this repository.
4. **Telemetry data is synthetic** — `raw_telemetry_capture.json` contains benchmark labels and test fixture identifiers:
   - `bookId: "book_epub_01"` — test fixture, not personal
   - `query: "novel 0"`, `"novel 1"`, etc. — synthetic test queries
   - `benchmark_date: "2026-11-28T19:28:39.173Z"` — benchmark timestamp
   - No personal activity data detected

### `raw_telemetry_capture.json` summary

- **File:** `docs/performance/runtime/raw_telemetry_capture.json`
- **Content:** Performance benchmark data from Vite + Vitest / Node.js + jsdom environment
- **Events:** 103 raw events covering startup, EPUB/PDF open, chapter turns, search, annotations
- **Metadata fields reviewed:**
  - `title` — not present in this file
  - `query` — synthetic values: "novel 0" through "novel 4"
  - `bookId` — test fixture: "book_epub_01"
  - `timestamps` — benchmark-relative, not wall-clock personal data
- **Assessment:** Synthetic test data. No personal activity or private information.

---

## 12. Stash Investigation (RESOLVED)

```
git stash list (before Phase 1)
82697a6 (refs/stash) On archive/luma-development-dec-2026: Freebuff: before switching to main (63a2f10e)
```

**Stash contents (35 files, 8,624 insertions, 440 deletions):**
- `Cargo.lock` — new file (5,483 lines)
- `apps/desktop/public/fixtures/mini-comic-deflate.cbz` — binary test fixture
- `apps/desktop/public/fixtures/mini-comic.cbz` — binary test fixture
- `apps/desktop/src/features/library/AddToCollectionModal.tsx` — new UI component
- Multiple reader view modifications (EPUB, PDF, CBZ, EInk, ReaderView)
- New test files: `readerEngineRouting.test.tsx`, `commandContract.test.ts`, `mockPersistenceIsolation.test.ts`, `zipArchive.test.ts`, `test_persistence_reopen.rs`
- Collection service improvements: `remove_book_from_collection` command
- Library UI: `progressMap` support in `BookTable`
- Documentation: PRACTICAL-* reports, `runtime-results.csv`
- Updated `raw_telemetry_capture.json` (new benchmark date: 2026-12-12)

**Action taken:** Stash applied, changes committed on `archive/luma-development-dec-2026` as `a70cd11`, pushed to remote.

---

## 13. Baseline Summary

| Check | Status |
|-------|--------|
| Working directory confirmed | ✅ |
| Git status inspected | ✅ — clean on `archive/luma-development-dec-2026` |
| All branches listed | ✅ |
| Commit history reviewed | ✅ |
| Remote URL recorded | ✅ — `https://github.com/Sarvadnya07/Luma.git` |
| Staged/unstaged changes | ✅ — none after Phase 1 |
| Untracked files | ✅ — none |
| Ignored files catalogued | ✅ |
| Worktrees identified | ✅ — 1 prunable worktree |
| Sizes measured | ✅ — target: 28 GB, .git: 8.2 MB |
| `.gitignore` reviewed | ✅ — Cargo.lock now tracked |
| Secrets scan (grep) | ✅ — no secrets found |
| Machine paths identified | ⚠️ — present in `.freebuff/` logs |
| Telemetry privacy review | ✅ — synthetic test data |
| `.freebuff/run.md` | ❌ — file does not exist |
| Stash inspected | ✅ — applied and committed |

---

## 14. Phase 1 Completion

### Archive branch created and pushed

- **Branch:** `archive/luma-development-dec-2026`
- **Local commit:** `a70cd11` — "archive: preserve Luma development snapshot"
- **Remote commit:** `a70cd116b43e44d225095a758a407c097c81c337`
- **Files preserved:** 37 files changed (8,624 insertions, 440 deletions)
- **Push status:** ✅ Successfully pushed to `origin/archive/luma-development-dec-2026`

### Verification

```bash
git ls-remote --heads origin | grep archive
a70cd116b43e44d225095a758a407c097c81c337	refs/heads/archive/luma-development-dec-2026
```

Remote SHA matches local commit SHA. ✅

---

## 15. Immediate Action Items (Remaining)

1. **Phase 2:** Security and privacy audit (formal documentation)
2. **Inspect prunable worktree** — determine if it contains unique work
3. **Phase 3:** Architecture and codebase audit
4. **Phase 4:** PR #1 and branch reconciliation
5. **Phase 5-6:** Engineering remediation and testing
6. **Phase 7-8:** CI readiness and backup verification
7. **Phase 9:** Storage reclamation (target/ deletion)

---

*End of Phase 0/1 baseline and preservation.*
