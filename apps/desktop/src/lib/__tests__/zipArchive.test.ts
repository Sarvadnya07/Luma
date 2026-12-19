import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateRawSync, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readZipEntries } from "../tauri";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number): Buffer {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value, 0);
  return buffer;
}

function u32(value: number): Buffer {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value, 0);
  return buffer;
}

interface TestEntry {
  name: string;
  method: number;
  payload: Buffer;
  original: Buffer;
  crc?: number;
  uncompressedSize?: number;
}

function buildZip(entries: TestEntry[]): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const crc = entry.crc ?? crc32(entry.original);
    const size = entry.uncompressedSize ?? entry.original.length;

    const local = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(entry.method),
      u16(0),
      u16(0),
      u32(crc),
      u32(entry.payload.length),
      u32(size),
      u16(name.length),
      u16(0),
      name,
      entry.payload,
    ]);
    locals.push(local);

    centrals.push(
      Buffer.concat([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0),
        u16(entry.method),
        u16(0),
        u16(0),
        u32(crc),
        u32(entry.payload.length),
        u32(size),
        u16(name.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        name,
      ])
    );

    offset += local.length;
  }

  const centralDirectory = Buffer.concat(centrals);
  const eocd = Buffer.concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entries.length),
    u16(entries.length),
    u32(centralDirectory.length),
    u32(offset),
    u16(0),
  ]);

  return new Uint8Array(Buffer.concat([...locals, centralDirectory, eocd]));
}

const PAGE_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5]);
const XML_BYTES = Buffer.from("<ComicInfo><PageCount>1</PageCount></ComicInfo>", "utf8");

function readFixture(name: string): Uint8Array {
  const url = new URL(`../../../public/fixtures/${name}`, import.meta.url);
  return new Uint8Array(readFileSync(fileURLToPath(url)));
}

describe("ZIP archive reader", () => {
  it("returns exact bytes for stored entries", async () => {
    const zip = buildZip([{ name: "page.png", method: 0, payload: PAGE_BYTES, original: PAGE_BYTES }]);
    const entries = await readZipEntries(zip);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.name).toBe("page.png");
    expect(entries[0]!.method).toBe(0);
    expect(Buffer.from(entries[0]!.data).equals(PAGE_BYTES)).toBe(true);
  });

  it("inflates raw-deflate entries to the exact original bytes", async () => {
    const zip = buildZip([
      { name: "page.png", method: 8, payload: deflateRawSync(PAGE_BYTES), original: PAGE_BYTES },
    ]);
    const entries = await readZipEntries(zip);
    expect(entries[0]!.method).toBe(8);
    expect(Buffer.from(entries[0]!.data).equals(PAGE_BYTES)).toBe(true);
  });

  it("inflates zlib-wrapped deflate entries to the exact original bytes", async () => {
    const zip = buildZip([
      { name: "page.png", method: 8, payload: deflateSync(PAGE_BYTES), original: PAGE_BYTES },
    ]);
    const entries = await readZipEntries(zip);
    expect(Buffer.from(entries[0]!.data).equals(PAGE_BYTES)).toBe(true);
  });

  it("reads every entry of a mixed archive", async () => {
    const zip = buildZip([
      { name: "page-01.png", method: 8, payload: deflateRawSync(PAGE_BYTES), original: PAGE_BYTES },
      { name: "page-02.png", method: 8, payload: deflateSync(PAGE_BYTES), original: PAGE_BYTES },
      { name: "ComicInfo.xml", method: 8, payload: deflateRawSync(XML_BYTES), original: XML_BYTES },
    ]);
    const entries = await readZipEntries(zip);
    expect(entries.map((entry) => entry.name)).toEqual(["page-01.png", "page-02.png", "ComicInfo.xml"]);
    expect(Buffer.from(entries[2]!.data).equals(XML_BYTES)).toBe(true);
  });

  it("fails loudly for an unsupported compression method", async () => {
    const zip = buildZip([{ name: "page.png", method: 12, payload: PAGE_BYTES, original: PAGE_BYTES }]);
    await expect(readZipEntries(zip)).rejects.toThrow(/Unsupported ZIP compression method 12/);
  });

  it("rejects a CRC mismatch instead of returning corrupt bytes", async () => {
    const zip = buildZip([
      { name: "page.png", method: 8, payload: deflateRawSync(PAGE_BYTES), original: PAGE_BYTES, crc: 0x1234 },
    ]);
    await expect(readZipEntries(zip)).rejects.toThrow(/CRC mismatch/);
  });

  it("rejects a declared size that does not match the inflated data", async () => {
    const zip = buildZip([
      {
        name: "page.png",
        method: 8,
        payload: deflateRawSync(PAGE_BYTES),
        original: PAGE_BYTES,
        uncompressedSize: PAGE_BYTES.length + 1,
      },
    ]);
    await expect(readZipEntries(zip)).rejects.toThrow(/size mismatch/);
  });

  it("rejects data that is not a ZIP archive", async () => {
    await expect(readZipEntries(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(/Not a ZIP archive/);
  });

  it("reads the committed stored and deflated CBZ fixtures with identical pages", async () => {
    const stored = await readZipEntries(readFixture("mini-comic.cbz"));
    const deflated = await readZipEntries(readFixture("mini-comic-deflate.cbz"));

    expect(stored.map((entry) => entry.name)).toEqual(["page-01.png", "page-02.png", "ComicInfo.xml"]);
    expect(deflated.map((entry) => entry.name)).toEqual(["page-01.png", "page-02.png", "ComicInfo.xml"]);
    expect(deflated.every((entry) => entry.method === 8)).toBe(true);

    const storedPages = stored.filter((entry) => entry.name.endsWith(".png"));
    const deflatedPages = deflated.filter((entry) => entry.name.endsWith(".png"));
    expect(deflatedPages).toHaveLength(2);
    for (let i = 0; i < storedPages.length; i += 1) {
      expect(
        Buffer.from(deflatedPages[i]!.data).equals(Buffer.from(storedPages[i]!.data))
      ).toBe(true);
    }
  });
});
