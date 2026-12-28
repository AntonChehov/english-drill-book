import { expect, it, vi } from "vitest";
import { sha256Hex } from "../digest";
import { readOwnPdf } from "./read-own";

const extract = vi.hoisted(() => vi.fn<(bytes: Uint8Array) => Promise<unknown>>());
vi.mock("./text", () => ({ loadPdfText: extract }));
const bytes = (text: string) => new TextEncoder().encode(text);
const handle = (text: string) =>
  ({
    getFile: async () => ({ arrayBuffer: async () => bytes(text).buffer }),
  }) as FileSystemFileHandle;

it("@req PACK-005 @req PACK-006 passes the verified bytes to PDF.js and refuses changed or swapped files", async () => {
  const original = bytes("practice");
  const hash = await sha256Hex(original);
  extract.mockResolvedValue([{ page: 1, lines: [{ text: "original" }] }]);
  await readOwnPdf("exercises", handle("practice"), hash);
  expect(extract).toHaveBeenCalledWith(original, undefined, false);
  extract.mockClear();
  await expect(readOwnPdf("exercises", handle("answers"), hash)).rejects.toMatchObject({
    role: "exercises",
    reason: "mismatch",
  });
  expect(extract).not.toHaveBeenCalled();
  await expect(readOwnPdf("keys", handle("changed"), hash)).rejects.toMatchObject({
    role: "keys",
    reason: "mismatch",
  });
});

it("@req PACK-005 reports unreadable bytes and empty text by role", async () => {
  const hash = await sha256Hex(bytes("practice"));
  const broken = { getFile: () => Promise.reject(new Error()) } as unknown as FileSystemFileHandle;
  await expect(readOwnPdf("keys", broken, hash)).rejects.toMatchObject({
    role: "keys",
    reason: "read",
  });
  extract.mockResolvedValue([{ page: 1, lines: [] }]);
  await expect(readOwnPdf("keys", handle("practice"), hash)).rejects.toMatchObject({
    role: "keys",
    reason: "text",
  });
});

it("@req PACK-006 unknown Murphy bytes retain runs and their actual digest", async () => {
  const content = bytes("replacement");
  const pages = [{ page: 1, lines: [{ text: "text" }], runs: [] }];
  extract.mockResolvedValue(pages);
  await expect(readOwnPdf("book", handle("replacement"), "other", [], true)).resolves.toEqual({
    pages,
    sha256: await sha256Hex(content),
    exact: false,
  });
  expect(extract).toHaveBeenLastCalledWith(content, undefined, true);
});

it("@req PACK-005 passes the key column regions with the verified book bytes", async () => {
  const columns = [{ from: 3, to: 4, boundaries: [200, 400] }];
  const hash = await sha256Hex(bytes("practice"));
  extract.mockResolvedValue([{ page: 1, lines: [{ text: "text" }] }]);
  await readOwnPdf("book", handle("practice"), hash, columns);
  expect(extract).toHaveBeenLastCalledWith(bytes("practice"), columns, false);
});
