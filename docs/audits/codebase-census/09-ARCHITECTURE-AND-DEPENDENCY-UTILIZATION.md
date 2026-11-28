# 09 — Architecture & Dependency Utilization

## Workspace & Crate Utilization
- **Active & Consumed Crates (`6/8`):** `luma-core`, `luma-anchor`, `luma-reader`, `luma-storage`, `luma-search`, `luma-security`.
- **Prototype / Config-Only Crates (`2/8`):**
  - `luma-ai`: Defines config/summary structs; not wired into Tauri commands or UI.
  - `luma-sync`: Defines change-record/batch structs; not wired into network transport or UI.
- **Boundary Enforcement:** Verified by `crates/luma-core/tests/test_architectural_boundaries.rs` and `crates/luma-storage/tests/architecture_boundaries.rs` (zero workspace dependency cycles; `luma-core` independent of Tauri/SQLite).
- **Frontend Packages (`6/6` active):** `@luma/ui`, `@luma/design-system`, `@luma/shared-types`, `@luma/library-ui`, `@luma/reader-ui`, `@luma/annotation-ui` are all consumed by `@luma/desktop`.
- **Test/Dev-Only Modules:** `apps/desktop/src/lib/mockData.ts` and `MockDataStore` in `tauri.ts` are fallback-only when running outside Tauri without integration transport.
