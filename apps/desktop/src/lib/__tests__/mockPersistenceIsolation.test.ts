import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReadingProgress } from "@luma/shared-types";
import { LumaApiClient, type LumaTransport } from "../tauri";

const MOCK_KEY_PREFIX = "luma_mock_";

function installSpiedStorage() {
  const store = new Map<string, string>();
  const reads: string[] = [];
  const writes: string[] = [];

  vi.stubGlobal("localStorage", {
    getItem: (key: string) => {
      reads.push(key);
      return store.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      writes.push(key);
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  });

  return { reads, writes };
}

function createTransportClient() {
  const invoke = vi.fn(async (command: string) => {
    if (command === "list_books") return [];
    return undefined;
  });
  const transport: LumaTransport = {
    invoke: invoke as unknown as LumaTransport["invoke"],
  };
  const client = new LumaApiClient({ transport, useMock: false });
  return { client, invoke };
}

const progress = {
  book_id: "book_great_gatsby",
  progress_percentage: 0.4,
  current_locator: "epubcfi(/6/4!/4/2:0)",
  current_chapter_title: "Chapter IV",
  current_page_number: 3,
  total_pages: 10,
  last_read_at: new Date().toISOString(),
  sync: {
    version: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    device_id: "dev_test",
    is_deleted: false,
  },
} satisfies ReadingProgress;

describe("mock persistence isolation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("never touches luma_mock_* storage while using the transport path", async () => {
    const { reads, writes } = installSpiedStorage();
    const { client, invoke } = createTransportClient();

    // Constructing the client must not read mock state either.
    expect(reads).toEqual([]);
    expect(writes).toEqual([]);

    await client.listBooks({ library_state: "active" });
    await client.createCollection("Transport Collection");
    await client.addBooksToCollection("col_transport", ["book_great_gatsby"]);
    await client.removeBookFromCollection("col_transport", "book_great_gatsby");
    await client.deleteCollection("col_transport");
    await client.addTagToBook("book_great_gatsby", "Transport Tag");
    await client.removeTagFromBook("book_great_gatsby", "tag_transport");
    await client.saveReadingProgress(progress);
    await client.setReadingStatus("book_great_gatsby", "reading");
    await client.restoreBook("book_great_gatsby");

    expect(invoke).toHaveBeenCalled();
    expect(reads.filter((key) => key.startsWith(MOCK_KEY_PREFIX))).toEqual([]);
    expect(writes.filter((key) => key.startsWith(MOCK_KEY_PREFIX))).toEqual([]);
  });

  it("does persist luma_mock_* state on the mock path", async () => {
    const { reads, writes } = installSpiedStorage();
    const client = new LumaApiClient({ useMock: true });

    await client.saveReadingProgress(progress);

    expect(writes).toContain("luma_mock_reading_progress_v1");
    expect(reads).toContain("luma_mock_reading_progress_v1");

    const saved = JSON.parse(
      (globalThis.localStorage.getItem("luma_mock_reading_progress_v1") ?? "{}") as string
    );
    expect(saved.book_great_gatsby.progress_percentage).toBe(0.4);
  });
});
