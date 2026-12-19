# Practical Failure Registry

| Finding ID | Severity | Capability | Failure / Limitation | Observed Runtime Evidence | Root Cause |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PRAC-001` | **P0 (Env Blocker)** | `RT-002`–`RT-010` | Interactive WebView2 UI automation cannot see or drive the `luma-desktop.exe` window | `EnumWindows` and `UIAutomationClient` returned `0` windows (`MainWindowHandle = 0`) | Agent PowerShell runner executes in an isolated Desktop/WindowStation separate from the interactive GUI desktop. |
| `PRAC-002` | **P2** | `IMP-005` | PDF cover extraction fails for PDFs without embedded cover XObjects | `get_book_cover_data_url` logged `COVER_EXTRACTION_FAILED_MSG="Failed to extract cover from book file."` / `No cover found` for `annihilation of caste_2004.pdf` and `04_buddha-or-karl-marx.pdf` | `PdfExtractor::extract` only extracts embedded cover images and does not rasterize PDF page 1 as a thumbnail fallback. |
