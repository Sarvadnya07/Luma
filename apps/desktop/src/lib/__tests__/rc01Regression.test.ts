import { describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { Annotation, Book, OpenDocumentResult } from "@luma/shared-types";
import { createReaderStore } from "../../state/readerState";
import { LumaApiClient } from "../tauri";
import {
  buildPdfTextLayerMap,
  resolvePdfAnnotationRawRange,
  serializePdfSelectionToAnchor,
} from "../../features/reader/pdfHighlight";
import { buildCharMapping } from "../../features/reader/highlightEngine";

function makeBook(id: string, title: string, _format: "epub" | "pdf"): Book {
  const now = new Date().toISOString();
  return {
    id,
    title,
    subtitle: null,
    series_id: null,
    series_index: null,
    description: null,
    publisher: null,
    published_date: null,
    language: "en",
    isbn: null,
    cover_image_id: null,
    cover_image_path: null,
    primary_file_id: `file-${id}`,
    reading_status: "reading",
    library_state: "active",
    trashed_at: null,
    author_ids: [],
    sync: { version: 1, created_at: now, updated_at: now, device_id: "00000000-0000-0000-0000-000000000001", is_deleted: false },
  };
}

describe("RC-01 Regression Suite", () => {
  it("PDF exact annotation highlighting disambiguates identical phrases by canonical offset", () => {
    const dom = new JSDOM(
      `<div class="textLayer"><span>First sentence with </span><span>target phrase</span><span> in the middle. Second sentence with </span><span>target phrase</span><span> at the end.</span></div>`
    );
    const layer = dom.window.document.querySelector(".textLayer") as HTMLElement;
    const spans = Array.from(layer.querySelectorAll("span"));
    const secondTargetSpan = spans[3]!;
    const range = dom.window.document.createRange();
    range.setStart(secondTargetSpan.firstChild!, 0);
    range.setEnd(secondTargetSpan.firstChild!, "target phrase".length);

    const serialized = serializePdfSelectionToAnchor(layer, range, 1);
    expect(serialized).not.toBeNull();
    expect(serialized!.quote).toBe("target phrase");
    expect(serialized!.documentRange.start.char_offset).toBeGreaterThan(50);

    const ann: Annotation = {
      id: "ann-pdf-2nd",
      book_id: "book-pdf",
      annotation_type: "highlight",
      color_hex: "#fef08a",
      quote: serialized!.quote,
      note: null,
      anchor_payload_json: JSON.stringify({
        exact: serialized!.quote,
        prefix: serialized!.prefix,
        suffix: serialized!.suffix,
        page_number: 1,
        range: serialized!.documentRange,
      }),
      sync: { version: 1, created_at: "", updated_at: "", device_id: "00000000-0000-0000-0000-000000000001", is_deleted: false },
    };

    const map = buildPdfTextLayerMap(layer);
    const resolved = resolvePdfAnnotationRawRange(map, ann);
    expect(resolved).toEqual({
      rawStart: serialized!.documentRange.start.char_offset,
      rawEnd: serialized!.documentRange.end.char_offset,
    });
    expect(map.rawText.slice(resolved!.rawStart, resolved!.rawEnd)).toBe("target phrase");
  });

  it("Reader settings persist via LumaApi and clamp invalid values on reload", async () => {
    const settingsBag: Record<string, unknown> = {};
    const api = {
      getSetting: vi.fn(async (key: string) => settingsBag[key] ?? null),
      setSetting: vi.fn(async (key: string, val: unknown) => {
        settingsBag[key] = val;
      }),
    } as unknown as LumaApiClient;

    const store1 = createReaderStore({ api });
    store1.getState().updateSettings({
      fontSize: 22,
      fontFamily: "sans",
      lineHeight: 1.5,
      theme: "sepia",
    });

    await vi.waitFor(() => expect(api.setSetting).toHaveBeenCalledTimes(1));

    // Simulate restart with a fresh store
    const store2 = createReaderStore({ api });
    await store2.getState().loadSettings();
    expect(store2.getState().settings.fontSize).toBe(22);
    expect(store2.getState().settings.fontFamily).toBe("sans");
    expect(store2.getState().settings.theme).toBe("sepia");

    // Out-of-bounds values are normalized
    settingsBag["reader_settings"] = { fontSize: 999, lineHeight: 0.1 };
    await store2.getState().loadSettings();
    expect(store2.getState().settings.fontSize).toBe(32);
    expect(store2.getState().settings.lineHeight).toBe(1.1);
  });

  it("Async lifecycle guards discard stale openBook responses and closeReader resets state", async () => {
    let resolveBookA!: (val: OpenDocumentResult) => void;
    const bookAPromise = new Promise<OpenDocumentResult>((res) => {
      resolveBookA = res;
    });

    const bookA = makeBook("book-a", "Book A", "epub");
    const bookB = makeBook("book-b", "Book B", "epub");

    const api = {
      getSetting: vi.fn(async () => null),
      setSetting: vi.fn(async () => {}),
      openReaderDocument: vi.fn((bookId: string) => {
        if (bookId === "book-a") return bookAPromise;
        return Promise.resolve({
          book: bookB,
          file: { id: "f-b", book_id: "book-b", format: "epub", relative_path: "b.epub", file_size_bytes: 100, sha256_hash: "b", original_filename: "b.epub", availability: "available", imported_at: "" },
          metadata: { title: "Book B", authors: [], format: "epub" },
          capabilities: { supports_reflow: true, supports_fixed_layout: false, supports_cfi: true, supports_page_coordinates: false, supports_embedded_fonts: true, supports_text_extraction: true },
          total_pages_or_spines: 2,
          toc: [],
          annotations: [],
          bookmarks: [],
          initial_progress: null,
        } satisfies OpenDocumentResult);
      }),
      startReadingSession: vi.fn(async () => null),
      completeReadingSession: vi.fn(async () => {}),
      getReaderChapter: vi.fn(async (bookId: string, idx: number) => ({
        spine_index: idx,
        title: `Chapter of ${bookId}`,
        html_content: `<p>Content for ${bookId}</p>`,
        text_content: `Content for ${bookId}`,
      })),
      saveReadingProgress: vi.fn(async () => {}),
    } as unknown as LumaApiClient;

    const store = createReaderStore({ api });
    const pA = store.getState().openBook(bookA);
    const pB = store.getState().openBook(bookB);

    await pB;
    resolveBookA({
      book: bookA,
      file: { id: "f-a", book_id: "book-a", format: "epub", relative_path: "a.epub", file_size_bytes: 100, sha256_hash: "a", original_filename: "a.epub", availability: "available", imported_at: "" },
      metadata: { title: "Book A", authors: [], format: "epub" },
      capabilities: { supports_reflow: true, supports_fixed_layout: false, supports_cfi: true, supports_page_coordinates: false, supports_embedded_fonts: true, supports_text_extraction: true },
      total_pages_or_spines: 2,
      toc: [],
      annotations: [],
      bookmarks: [],
      initial_progress: null,
    });
    await pA;

    expect(store.getState().currentBook?.id).toBe("book-b");
    expect(store.getState().currentChapter?.title).toBe("Chapter of book-b");

    store.getState().closeReader();
    expect(store.getState().currentBook).toBeNull();
    expect(store.getState().currentChapter).toBeNull();
    expect(store.getState().leftPdfPageData).toBeNull();
    expect(store.getState().searchQuery).toBe("");
  });

  it("EPUB char mapping resolves target offset directly without rendered search marks", () => {
    const dom = new JSDOM(`<div id="root"><p id="p1">Alpha beta.</p><p id="p2">Gamma delta epsilon.</p></div>`);
    const root = dom.window.document.getElementById("root") as HTMLElement;
    const mapping = buildCharMapping(root);
    const offset = mapping.rawText.indexOf("delta");
    expect(offset).toBeGreaterThan(0);
    const entry = mapping.rawToNode[offset];
    expect(entry?.node.parentElement?.id).toBe("p2");
  });
});
