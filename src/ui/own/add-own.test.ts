import { expect, it, vi } from "vitest";
import type { ReadResult } from "../../domain/books/types";
import { packOf } from "../../storage/db/db.fixture";
import { readOwnPack } from "./add-own";

const mocked = vi.hoisted(() => ({
  readPdf: vi.fn<() => Promise<unknown[]>>(),
  readBook: vi.fn<() => ReadResult>(),
}));
vi.mock("../../storage/pdf/read-own", () => ({ readOwnPdf: mocked.readPdf }));
vi.mock("../../domain/books/golitsynsky/reader", () => ({
  golitsynskyProfile: {},
  readGolitsynsky: mocked.readBook,
}));

it("@req PACK-001 @req PACK-005 refuses an invalid pack with the JSON path and rule", async () => {
  mocked.readPdf.mockResolvedValue([{ page: 1, lines: [] }]);
  mocked.readBook.mockReturnValue({ ok: true, pack: { ...packOf("own-book"), units: [] } });
  await expect(readOwnPack({})).rejects.toMatchObject({
    details: expect.stringContaining("/units: minItems"),
  });
});

it("@req PACK-005 refuses unpaired or unreadable entries before storage", async () => {
  mocked.readPdf.mockResolvedValue([{ page: 1, lines: [] }]);
  mocked.readBook.mockReturnValue({ ok: false, problems: [{ kind: "key-missing", id: "2" }] });
  await expect(readOwnPack({})).rejects.toMatchObject({
    details: "не найден ключ 2 (ошибок: 1)",
  });
});
