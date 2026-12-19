# Practical Final Assessment

**Does Luma actually work as a desktop reader?**
**Launch and initial SQLite-backed library loading are verified in the real Tauri 2 + WebView2 runtime (`luma-desktop.exe` started, initialized `LumaAppContext`, and loaded 2 real PDFs from SQLite), but interactive end-to-end reading, import, annotation, search, knowledge, backup, and settings workflows are `BLOCKED` from automated verification in this runner because the agent's PowerShell session cannot access the interactive GUI Desktop (`0` visible windows in `UIAutomationClient`).**

## Reality-Based Metrics (Phase H)
- **Total discovered capabilities:** `48`
- **Implemented in source (`COMPLETE` + `PARTIAL`):** `41` (`40` + `1`)
- **Connected across layers:** `41`
- **Passed in real runtime (`PASS`):** `1` (`LIB-001` initial load; plus `RT-001-LAUNCH` startup)
- **Failed in real runtime (`FAIL`):** `0`
- **Partially passed in real runtime (`PARTIAL`):** `1` (`IMP-005` PDF cover fallback)
- **Blocked in real runtime (`BLOCKED`):** `39` (interactive workflows blocked by isolated WindowStation)
- **Not tested (`NOT_TESTED`):** `7` (`FMT-007`, `AI-001`, `SYNC-001`, `INT-001`, `INT-002`, `INT-003`, `UPD-001`)
- **Practical pass rate (`PASS / (PASS + FAIL + PARTIAL)`):** `1 / 2` = **`50.0%`**
- **Runtime test coverage (`(PASS + FAIL + PARTIAL) / 48`):** `2 / 48` = **`4.2%`**

## Classification
**`BLOCKED`** — Previous codebase census claims of `32 verified operational` capabilities rested on Rust/Vitest integration tests rather than interactive WebView2 desktop execution. Full practical desktop sign-off requires running Journeys 01–10 interactively in an accessible GUI desktop session.
