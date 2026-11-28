# LUMA RC-04 — Security Report

## 1. Content Security Policy (`apps/desktop/src-tauri/tauri.conf.json`)
- **Active Policy:**
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: asset: blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';`
- **Verified Protections:**
  - `script-src 'self'`: No `'unsafe-inline'`, no `'unsafe-eval'`, no remote scripts.
  - `img-src 'self' data: asset: blob:`: No `https:` wildcard; allows local Tauri `asset:` covers, `blob:` object URLs, and `data:` URIs.
  - `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`: Blocks plugin objects, base-tag hijacking, external form posts, and framing.
  - `style-src 'self' 'unsafe-inline'`: Retained solely for React inline `style={{ ... }}` positioning (PDF.js `textLayer`, `TextSelectionToolbar`, EPUB dynamic typography).

## 2. Resource, Archive & Sanitization Controls
- **HTML/EPUB Sanitization:** `luma-security` HTML sanitizer strips scripts, event handlers, and `javascript:` protocols (verified by `luma-security` unit tests and `sanitizeHtml.test.ts`).
- **Path Traversal & Owned File Deletion:** `BookService::delete_book_permanently` and `MaintenanceService::reconcile_pending_operations` canonicalize paths and verify containment within `library_dir` / `covers_dir` / `staging_dir` before deletion.
- **Zero Unconsented Network Calls:** `IntegrationsPluginsView` and `SyncDeviceCenter` perform zero outbound HTTP requests.
