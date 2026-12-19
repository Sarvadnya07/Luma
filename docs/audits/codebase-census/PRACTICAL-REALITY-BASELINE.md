# Practical Reality Baseline

- **Audit Timestamp:** 2026-12-05T16:34:25+05:30
- **Git Branch:** `main`
- **HEAD Commit:** `eef350be6eb55677f73bd2c96f9ea166a7c76405`
- **Launch Command:** `pnpm --filter @luma/desktop exec tauri dev`
- **Executable:** `target/debug/luma-desktop.exe` (PID `22644`, Windows Session `1`)
- **Vite Dev Server:** `http://localhost:1420/` (`ready in 526 ms`)
- **Data Directory Observed:** `<APP_DATA_DIR>` (`luma.db`, `library/`, `staging/`, `backups/`). Note: `LUMA_DATA_DIR` env var is supported in `apps/desktop/src-tauri/src/main.rs` for profile isolation.

## Environment Capability & Limitation
- **Backend + WebView2 Startup:** **SUCCEEDED.** Rust `LumaAppContext::try_new` initialized SQLite and Event Bridge (`Luma Backend-01 Application Services and Event Bridge active`), and WebView2 mounted React and executed initial Tauri IPC calls (`list_authors`, `list_tags`, `list_collections`, `list_books`, `get_book_cover_data_url`).
- **Interactive Desktop GUI Automation:** **BLOCKED.** `EnumWindows` and `System.Windows.Automation.AutomationElement.RootElement.FindAll(...)` from the agent runner's PowerShell process returned `0` visible windows (`MainWindowHandle = 0`), preventing automated clicking, typing, text selection, modal interaction, or WebView2 screenshot capture in this runner's isolated Desktop/WindowStation.
