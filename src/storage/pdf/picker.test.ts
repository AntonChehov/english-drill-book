// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { canPickPdf, pickPdf } from "./picker";

afterEach(() => vi.unstubAllGlobals());

it("@req PACK-005 @req PROD-002 detects availability and uses a single PDF filter", async () => {
  expect(canPickPdf()).toBe(false);
  const handle = { name: "original.pdf" } as FileSystemFileHandle;
  const open = vi.fn<() => Promise<FileSystemFileHandle[]>>().mockResolvedValue([handle]);
  vi.stubGlobal("showOpenFilePicker", open);
  expect(canPickPdf()).toBe(true);
  expect(await pickPdf()).toBe(handle);
  expect(open).toHaveBeenCalledWith({
    multiple: false,
    excludeAcceptAllOption: true,
    types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
  });
});

it("@req PACK-005 cancellation leaves the caller's partial selection alone", async () => {
  vi.stubGlobal(
    "showOpenFilePicker",
    vi
      .fn<() => Promise<FileSystemFileHandle[]>>()
      .mockRejectedValue(new DOMException("cancel", "AbortError")),
  );
  expect(await pickPdf()).toBeUndefined();
});

it("@req PACK-005 rejects other extensions and accepts PDF without regard to case", async () => {
  const open = vi
    .fn<() => Promise<FileSystemFileHandle[]>>()
    .mockResolvedValueOnce([{ name: "package.json" } as FileSystemFileHandle])
    .mockResolvedValueOnce([{ name: "original.PDF" } as FileSystemFileHandle]);
  vi.stubGlobal("showOpenFilePicker", open);
  expect(await pickPdf()).toBe("not-pdf");
  expect(await pickPdf()).toEqual({ name: "original.PDF" });
});
