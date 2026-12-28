import { expect, it, vi } from "vitest";
import type { ReadResult } from "../../domain/books/types";
import { packOf } from "../../storage/db/db.fixture";
import hashes from "../../domain/books/own-hashes.json";
import { readOwnPack } from "./add-own";

const mocked = vi.hoisted(() => ({
  readPdf: vi.fn<() => Promise<unknown>>(),
  readBook: vi.fn<() => ReadResult>(),
  readMurphy: vi.fn<() => ReadResult>(),
  recognise: vi.fn<() => ReadResult>(),
  readText: vi.fn<() => Promise<unknown[]>>(),
}));
vi.mock("../../domain/books/murphy/profiles", () => ({
  essentialProfile: { id: "essential-4", keyFrom: 260, keyStarts: [30], keyPitch: 154.8 },
  englishProfile: { id: "english-4", keyFrom: 326, keyStarts: [78], keyPitch: 232.1 },
}));
vi.mock("../../domain/books/murphy/reader", () => ({ readMurphy: mocked.readMurphy }));
vi.mock("../../domain/books/murphy/recognise", () => ({ recogniseMurphy: mocked.recognise }));
vi.mock("../../storage/pdf/read-own", () => ({
  readOwnPdf: mocked.readPdf,
  readOwnText: mocked.readText,
}));
vi.mock("../../domain/books/golitsynsky/reader", () => ({
  golitsynskyProfile: {},
  readGolitsynsky: mocked.readBook,
}));

it("@req PACK-001 @req PACK-005 refuses an invalid pack with the JSON path and rule", async () => {
  mocked.readPdf.mockResolvedValue({
    pages: [{ page: 1, lines: [] }],
    sha256: "hash",
    exact: true,
  });
  mocked.readBook.mockReturnValue({ ok: true, pack: { ...packOf("own-book"), units: [] } });
  await expect(readOwnPack({ edition: "golitsynsky-9", documents: {} })).rejects.toMatchObject({
    details: expect.stringContaining("/units: minItems"),
  });
});

it.each([
  ["unit-repeated", "2", "неоднозначное расположение раздела 2"],
  ["key-repeated", "", "неоднозначное расположение ключа"],
] as const)("@req BOOK-004 explains ambiguous %s", async (kind, id, message) => {
  mocked.readPdf.mockResolvedValue({
    pages: [{ page: 1, lines: [] }],
    sha256: "hash",
    exact: true,
  });
  mocked.readBook.mockReturnValue({ ok: false, problems: [{ kind, id }] });
  await expect(readOwnPack({ edition: "golitsynsky-9", documents: {} })).rejects.toMatchObject({
    details: `${message} (ошибок: 1)`,
  });
});

it("@req PACK-005 refuses unpaired or unreadable entries before storage", async () => {
  mocked.readPdf.mockResolvedValue({
    pages: [{ page: 1, lines: [] }],
    sha256: "hash",
    exact: true,
  });
  mocked.readBook.mockReturnValue({ ok: false, problems: [{ kind: "key-missing", id: "2" }] });
  await expect(readOwnPack({ edition: "golitsynsky-9", documents: {} })).rejects.toMatchObject({
    details: "не найден ключ 2 (ошибок: 1)",
  });
});

it.each(["essential-4", "english-4"] as const)(
  "@req PACK-001 @req PACK-005 @req PACK-006 routes %s through its verified book and validator",
  async (edition) => {
    const handle = {} as FileSystemFileHandle;
    const pages = [{ page: 1, lines: [] }];
    mocked.readPdf.mockResolvedValue({ pages, sha256: hashes[edition].book, exact: true });
    const pack = { ...packOf(edition), license: "MIT" };
    mocked.readMurphy.mockReturnValue({ ok: true, pack });
    await expect(readOwnPack({ edition, documents: { book: handle } })).resolves.toEqual(pack);
    expect(mocked.readPdf).toHaveBeenLastCalledWith(
      "book",
      handle,
      hashes[edition].book,
      expect.arrayContaining([
        expect.objectContaining({ from: edition === "essential-4" ? 260 : 326 }),
      ]),
      true,
    );
    expect(mocked.readMurphy).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: edition }),
      pages,
      {
        sha256: hashes[edition].book,
        pages: 1,
      },
    );
    mocked.readMurphy.mockReturnValue({ ok: true, pack: { ...pack, units: [] } });
    await expect(readOwnPack({ edition, documents: { book: handle } })).rejects.toMatchObject({
      details: expect.stringContaining("/units: minItems"),
    });
  },
);

it("@req PACK-006 recognises unknown bytes and records their actual document information", async () => {
  const pages = [
    { page: 1, lines: [] },
    { page: 2, lines: [] },
  ];
  const pack = { ...packOf("essential-4"), license: "MIT" };
  mocked.readPdf.mockResolvedValue({ pages, sha256: "actual", exact: false });
  mocked.recognise.mockReturnValue({ ok: true, pack });
  await expect(
    readOwnPack({ edition: "essential-4", documents: { book: {} as FileSystemFileHandle } }),
  ).resolves.toEqual(pack);
  expect(mocked.recognise).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "essential-4" }),
    pages,
    {
      sha256: "actual",
      pages: 2,
    },
  );
});
