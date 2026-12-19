# Phase 2 — Security and Privacy Audit

**Date:** 2026-12-19  
**Auditor:** Buffy (Freebuff coding agent)  
**Repository:** https://github.com/Sarvadnya07/Luma  
**Branch audited:** `archive/luma-development-dec-2026` (a70cd11)

---

## 1. Executive Summary

| Finding | Status |
|---------|--------|
| Cloud API keys/secrets | ✅ None found |
| Passwords/credentials in source | ✅ None found |
| Private keys/certificates | ✅ None found |
| `.env` files | ✅ None present |
| Personal email addresses in source | ✅ None found |
| Machine-specific paths in committed source | ⚠️ Present in `.freebuff/` logs only (gitignored) |
| Database content review | ✅ 4 test books, standard schema |
| Test fixture content | ✅ Generic placeholder content |
| Runtime telemetry privacy | ✅ Synthetic benchmark data |
| `.freebuff/run.md` | ❌ Does not exist |
| Git history for accidentally committed secrets | ✅ Clean |
| Stash contents (before Phase 1) | ✅ Engineering work, no secrets |

**Overall assessment:** No critical security or privacy findings. The repository is safe for public archival.

---

## 2. Scope and Methodology

### 2.1 Files and directories scanned

- All committed source files (Rust, TypeScript, JSON, Markdown)
- `.gitignore` and configuration files
- `.freebuff/` directory (gitignored, but inspected for privacy)
- `data/` directory (gitignored, user data)
- `reports/` directory (gitignored, test reports)
- `docs/performance/runtime/raw_telemetry_capture.json`
- Git history (all branches)

### 2.2 Exclusions

- `target/` — build artifacts (gitignored)
- `node_modules/` — dependencies (gitignored)
- `dist/` — build outputs (gitignored)
- `apps/desktop/dist/assets/*.mjs` — bundled library code (excluded from source scans)

### 2.3 Tools used

- `grep` with regex patterns for common secret formats
- `find` for credential file extensions
- Manual inspection of key files
- SQLite query for database content review

---

## 3. Secret Scanning Results

### 3.1 Cloud API keys and tokens

**Pattern tested:**
- AWS Access Key IDs (`AKIA[0-9A-Z]{16}`)
- GitHub Personal Access Tokens (`ghp_[A-Za-z0-9]{36}`)
- GitLab PATs (`glpat-[A-Za-z0-9]{36}`)
- Stripe keys (`sk_live_[A-Za-z0-9]{32}`)
- Generic secret patterns

**Result:** ✅ **No cloud secrets found**

### 3.2 Passwords and credentials in source

**Pattern tested:**
- `password`, `passwd`, `secret`, `api_key`, `apiKey`
- `access_token`, `accessToken`
- `PRIVATE KEY`, `-----BEGIN`

**Result:** ✅ **No credentials found in source**

Note: PDF.js library code in `dist/` contains password-related strings for PDF decryption — this is third-party library code, not application secrets.

### 3.3 `.env` files

```
find . -name ".env*" (excluding gitignored dirs)
Result: None found
```

✅ No `.env` files present.

### 3.4 Private keys and certificates

**Extensions searched:** `.pem`, `.key`, `.crt`, `.pfx`, `.p12`

**Result:** ✅ **No key or certificate files found**

### 3.5 Email addresses and account identifiers

**Result:** ✅ **No personal email addresses found in committed source**

The only email pattern found was in PDFs and bundled library code, not in application source.

### 3.6 Git history audit

**Commits touching secret-like files:**
```
beb69b2 fix(ci): drop removed `unlicensed` key from deny.toml
2fccef4 fix(ci): replace removed `unknown` key in deny.toml with `unlicensed`
```

These are CI configuration changes to `deny.toml` — not credential exposure.

✅ **No accidentally committed secrets in Git history**

---

## 4. `.freebuff/` Directory Analysis

The `.freebuff/` directory is gitignored and contains agent session logs.

### 4.1 Contents

| File | Size | Assessment |
|------|------|------------|
| `.freebuff/.gitignore` | 114 B | Standard agent ignore rules |
| `.freebuff/bridge.log` | 105 B | Bridge URL and test book ID — non-sensitive |
| `.freebuff/bridge.log.err` | 329 B | **Contains machine path** `C:\Users\ASUS\...` |
| `.freebuff/preview-*.log` | 1,653 B | Vite dev server output |
| `.freebuff/preview-*.log.err` | 4,929 B | **Contains machine path** `C:/Users/ASUS/...` |
| `.freebuff/vite-dev.log` | 33,205 B | **Contains machine paths** and source snippets |
| `.freebuff/vite-dev.pid` | 4 B | Process ID |
| `.freebuff/project-id` | 37 B | UUID identifier |

### 4.2 Privacy assessment

- **No secrets detected** in `.freebuff/` logs
- **Machine-specific paths present:** `C:\Users\ASUS\Desktop\...\Luma` appears in log files
- **No `.freebuff/run.md` exists** — the file referenced in the prompt was not found
- **These files are gitignored** and will not be committed or pushed

**Recommendation:** `.freebuff/` logs are safe to keep locally but should not be shared or committed. The machine paths are a minor privacy concern for the local machine only.

---

## 5. Runtime Telemetry Privacy Review

### 5.1 File: `docs/performance/runtime/raw_telemetry_capture.json`

**Content type:** Performance benchmark data from Vite + Vitest / Node.js + jsdom

**Metadata fields examined:**

| Field | Value | Assessment |
|-------|-------|------------|
| `benchmark_date` | `2026-11-28T19:28:39.173Z` / `2026-12-12T21:24:49.404Z` | Benchmark timestamps, not personal |
| `query` | `"novel 0"`, `"novel 1"`, `"novel 2"`, `"novel 3"`, `"novel 4"` | Synthetic test queries |
| `bookId` | `"book_epub_01"` | Test fixture identifier |
| `title` | Not present in this file | N/A |
| `timestamp` | Benchmark-relative (e.g., 1059.4768) | Not wall-clock personal data |
| `iteration` | 1-10 | Test iteration numbers |

**Events:** 103 raw events covering:
- App startup
- Tauri ready
- React mount
- Library visible
- EPUB/PDF open
- Chapter turns
- Search results
- Annotation saves

**Assessment:** ✅ **Synthetic test data. No personal activity or private information.**

The benchmark date change from `2026-11-28` to `2026-12-12` in the stashed work reflects a re-run of benchmarks, not personal activity tracking.

### 5.2 Stashed telemetry changes

The stash contained modifications to `raw_telemetry_capture.json`:
- Updated benchmark date to `2026-12-12T21:24:49.404Z`
- Updated performance statistics (min, median, p95, max values)
- No new metadata fields added
- No personal data introduced

✅ **Telemetry remains synthetic and privacy-safe**

---

## 6. Database Content Review

### 6.1 File: `data/luma.db`

**Status:** Gitignored (`*.sqlite`, `*.db` in `.gitignore`)

**Schema tables:**
```
annotations          books_fts            reading_progress     study_reviews
authors              books_fts_config     reading_sessions     tags
background_jobs      books_fts_content    research_drafts     book_collections
book_authors         books_fts_data       research_evidence    collections
book_files           books_fts_docsize    research_questions   bookmarks
book_tags            books_fts_idx        series               change_records
bookmarks            cover_images         research_projects    notes
books                flashcards           research_drafts      settings
```

**Book count:** 4 books

**Assessment:** ✅ Standard Luma application database with test/sample books. No sensitive user data detected.

### 6.2 File: `data/library/`

**Contents:**
```
book_01a07db5fc6371b39ccce6a6259e2931_sample_book.epub  (1,768 B) — EPUB document
book_01a07db5fc8177a2b3d83d500fe2faae_sample_doc.pdf     (468 B)  — PDF document
book_01a07dbf0d2b7c23be700e9dd6f14d74_sample.txt          (1,107 B)— UTF-8 text
covers/                                                      — directory
```

**Assessment:** ✅ Sample/test books. These are placeholder documents for testing the reader.

### 6.3 File: `data/staging/`

**Contents:** Empty directory

**Assessment:** ✅ No data to review.

---

## 7. Test Fixture Review

### 7.1 `tests/fixtures/sample_book.epub`

EPUB document. Contains generic EPUB structure (`mimetype`, `META-INF/container.xml`). No personal content.

### 7.2 `tests/fixtures/sample_doc.pdf`

PDF document (468 B, version 1.4, 1 page). Minimal test file.

### 7.3 `tests/fixtures/reader/`

Contains text about "The Philosophy of Modern Reading" — generic placeholder content about reading, knowledge architecture, and multilingual text samples (Devanagari, Japanese, German). No personal information.

### 7.4 New fixtures from stash (now committed)

```
apps/desktop/public/fixtures/mini-comic.cbz        (2,039 B)
apps/desktop/public/fixtures/mini-comic-deflate.cbz(868 B)
```

CBZ (comic book) test fixtures. Binary files for testing the CBZ reader.

✅ **All test fixtures contain generic placeholder or test data**

---

## 8. Reports Directory Review

### 8.1 Contents

```
reports/
├── luma-check-20260831-171742.log
├── luma-check-20260831-171844.log
├── luma-check-20260831-172025.log
├── luma-check-20260831-172402.log
└── luma-check-20260831-172424.log
```

### 8.2 Content assessment

These are Windows PowerShell transcript logs from `luma-check.ps1` health check scripts. They contain:

- **Machine name:** `SARVADNYA07`
- **Username:** `SARVADNYA07\CodexSandboxOffline`
- **Machine paths:** `C:\Users\ASUS\Desktop\STUDY\PROJECTS\Luma`
- **Project structure and test results**

**Assessment:** ⚠️ These reports contain machine-specific paths and usernames. However:
- They are in `reports/` which is **gitignored**
- They are not committed to the repository
- They are local test artifacts

These are safe to keep locally but should not be committed.

---

## 9. Source Code Privacy Review

### 9.1 Named authors in Git history

```
git log --all --oneline --author="Sarvadnya"
a70cd11 archive: preserve Luma development snapshot
...
eef350b feat(audits): Add comprehensive documentation...
```

The author name "Sarvadnya" appears in Git commit metadata. This is normal open-source authorship and not a privacy concern for a public repository.

### 9.2 Path references in source

**Search for `C:\Users\[A-Za-z]` in committed source (excluding dist/, node_modules/, target/):**

**Result:** ✅ **No machine-specific paths in committed source code**

All path references in committed source use relative paths or Tauri path APIs.

### 9.3 Library UI review

`packages/library-ui/src/index.tsx` was modified in the stash to add `progressMap` support. The code is a React component for displaying books in a table. No privacy issues.

---

## 10. Findings Summary

| Category | Finding | Severity | Action |
|----------|---------|----------|--------|
| Cloud secrets | None found | — | None |
| Credentials in source | None found | — | None |
| Private keys | None found | — | None |
| `.env` files | None present | — | None |
| Personal emails in source | None found | — | None |
| Machine paths in committed source | None found | — | None |
| Machine paths in `.freebuff/` logs | Present (gitignored) | Low | Keep gitignored; do not commit |
| Machine paths in `reports/` | Present (gitignored) | Low | Keep gitignored; do not commit |
| Telemetry data | Synthetic test data | — | None |
| Database content | 4 test books, standard schema | — | Preserve (user data) |
| Test fixtures | Generic placeholder content | — | None |
| Git history secrets | None found | — | None |
| `.freebuff/run.md` | File does not exist | — | N/A |

---

## 11. Recommendations

### 11.1 Immediate actions (none required)

No critical security or privacy issues require immediate action.

### 11.2 Best practices

1. **Keep `.freebuff/` gitignored** — it contains machine paths
2. **Keep `reports/` gitignored** — it contains machine-specific test logs
3. **Keep `data/` gitignored** — it contains user libraries and databases
4. **Consider adding a `.env.example`** if the application will use environment variables in the future (currently none exist)

### 11.3 For future development

1. If telemetry begins capturing real user data, implement privacy review before committing
2. If `.env` files are introduced, ensure `.env.example` is committed and `.env` remains gitignored
3. Continue using synthetic test data in benchmarks and fixtures

---

## 12. Conclusion

**The Luma repository is safe for public archival and GitHub backup.**

No secrets, credentials, personal information, or private data were found in committed source code, documentation, or test fixtures. The only machine-specific paths are in gitignored directories (`.freebuff/`, `reports/`). Runtime telemetry contains synthetic benchmark data with test fixture identifiers.

The archive branch (`archive/luma-development-dec-2026`) preserves all local development work without exposing any private information.

---

*End of Phase 2 security and privacy audit.*
