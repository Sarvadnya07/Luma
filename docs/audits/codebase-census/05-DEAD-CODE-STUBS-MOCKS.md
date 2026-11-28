# 05 — Dead Code, Stubs, Mocks & Incomplete Implementations

1. **Source Marker Scan (`TODO|FIXME|XXX|HACK|unimplemented!|todo!`):** `0` matches across `crates/`, `apps/desktop/src/`, and `packages/` (excluding `xxxx...` UUID template in `apps/desktop/src/lib/uuid.ts`).
2. **Stub / Config-Only Crates:**
   - `crates/luma-ai/src/lib.rs`: Defines `AiProviderConfig`, `SummaryRequest`, `SummaryResponse`, and `validate_summary_request` only. No Ollama/LLM HTTP client or Tauri command exists (`STUB`).
   - `crates/luma-sync/src/lib.rs`: Defines `OperationType`, `ChangeRecord`, `SyncBatch`, `ConflictResolutionStrategy` only. No transport, pairing, or sync engine exists (`CONFIG_ONLY`).
3. **Browser-Dev / Test Mock Layer:**
   - `apps/desktop/src/lib/mockData.ts` & `MockDataStore` in `apps/desktop/src/lib/tauri.ts`: Used **only** when running outside Tauri (`!isTauri()`) without `BROWSER-INTEGRATION` transport, and in unit tests. Not used as a production Tauri desktop fallback.
4. **Intentional Unavailable States (Honest UI):**
   - `apps/desktop/src/features/devices/SyncDeviceCenter.tsx`: Renders explicit `Local-Only Release` / `Multi-Device Sync Is Not Available Yet` state when `syncAvailable` is `false`.
   - `apps/desktop/src/features/plugins/IntegrationsPluginsView.tsx`: Renders explicit `Not Available in This Release` state for Readwise, Zotero, OPDS, and plugins.
   - `crates/luma-reader/src/canonical.rs`: Rejects `DocumentFormat::Cbr` with `UnsupportedFormat`.
