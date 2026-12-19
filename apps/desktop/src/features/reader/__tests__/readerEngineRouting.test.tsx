// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "@luma/shared-types";
import { ReaderView } from "../ReaderView";
import { useReaderStore } from "../../../state/readerState";
import { LumaApi } from "../../../lib/tauri";

const book = {
  id: "book_cbz",
  title: "Comic Book",
  subtitle: null,
  author_ids: [],
  series_id: null,
  series_index: null,
  description: null,
  publisher: null,
  published_date: null,
  language: "en",
  isbn: null,
  cover_image_id: null,
  cover_image_path: null,
  primary_file_id: "file_cbz",
  reading_status: "reading",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
} as unknown as Book;

const documentData = {
  file: {
    id: "file_cbz",
    book_id: "book_cbz",
    canonical_path: "/library/comic.cbz",
    format: "cbz",
    mime_type: "application/vnd.comicbook+zip",
    file_size_bytes: 1024,
    sha256_hash: "hash",
    imported_at: "2026-01-01T00:00:00Z",
    availability: "available",
  },
  metadata: {
    title: "Comic Book",
    authors: [],
    language: "en",
    publisher: null,
    description: null,
    isbn: null,
    format: "cbz",
    total_pages_or_spines: 2,
  },
  toc: [],
  total_pages_or_spines: 2,
  capabilities: {
    supports_reflow: false,
    supports_fixed_layout: true,
    supports_cfi: false,
    supports_page_coordinates: true,
    supports_embedded_fonts: false,
    supports_text_extraction: false,
  },
  initial_progress: null,
} as unknown as ReturnType<typeof useReaderStore.getState>["documentData"];

const flush = async () => {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
};

describe("ReaderView engine routing", () => {
  let container: HTMLDivElement;
  let root: Root;
  let pageBlob: Blob | null;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    pageBlob = null;
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn((blob: Blob) => {
        pageBlob = blob;
        return "blob:luma-page";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    // A page view into a larger archive buffer: the blob must carry only the
    // page bytes, not the whole archive.
    const archive = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0]);
    vi.spyOn(LumaApi, "readDocumentResource").mockResolvedValue(archive.subarray(0, 8));
    vi.spyOn(LumaApi, "setSetting").mockResolvedValue(undefined);
    useReaderStore.setState({
      currentBook: book,
      documentData,
      loading: false,
      readingProgress: null,
      settings: {
        ...useReaderStore.getState().settings,
        theme: "light",
      },
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("keeps the fixed-layout engine mounted and swaps E-Ink without a Suspense fallback", async () => {
    await act(async () => {
      root.render(<ReaderView book={book} />);
    });
    await flush();

    const engineHost = () => container.querySelector('[data-reader-engine="cbz"]');
    expect(engineHost()).not.toBeNull();
    // The lazy CBZ engine actually mounted and painted its page, not just the
    // routing wrapper.
    expect(container.querySelector('img[alt="Page 1"]')).not.toBeNull();
    expect(pageBlob?.size).toBe(8);
    expect(pageBlob?.type).toBe("image/png");
    const engineHostBefore = engineHost();
    expect(container.textContent).not.toContain("Loading document viewport");

    await act(async () => {
      useReaderStore.setState({
        settings: { ...useReaderStore.getState().settings, theme: "eink" },
      });
    });

    expect(container.querySelector('[data-reader-engine="eink"]')).not.toBeNull();
    expect(container.textContent).not.toContain("Loading document viewport");
    expect(container.textContent).toContain("← Library");
    expect(container.textContent).toContain("Image-based comic");
    expect(container.textContent).not.toContain("Loading reading content");
    // Same engine node: the theme switch hid nothing by remounting the engine.
    expect(engineHost()).toBe(engineHostBefore);

    await act(async () => {
      useReaderStore.setState({
        settings: { ...useReaderStore.getState().settings, theme: "dark" },
      });
    });

    expect(container.querySelector('[data-reader-engine="eink"]')).toBeNull();
    expect(container.querySelector('[data-reader-engine="cbz"]')).toBe(engineHostBefore);
    expect(container.textContent).not.toContain("Loading document viewport");
  });
});
