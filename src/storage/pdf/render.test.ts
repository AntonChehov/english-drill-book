// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openPdf } from "./render";

const mocks = vi.hoisted(() => ({
  options: undefined as
    | undefined
    | {
        disableStream: boolean;
        disableAutoFetch: boolean;
        range: { requestDataRange(begin: number, end: number): void };
      },
  terminated: vi.fn<() => void>(),
  workerDestroyed: vi.fn<() => void>(),
  taskDestroyed: vi.fn<() => void>(),
  received: vi.fn<(begin: number, bytes: Uint8Array) => void>(),
  pending: false,
}));
vi.mock("./text", () => ({
  startWorker: async () => ({ terminate: mocks.terminated }),
  loadPdfLibrary: async () => ({
    PDFWorker: class {
      destroy() {
        mocks.workerDestroyed();
      }
    },
    PDFDataRangeTransport: class {
      onDataRange(begin: number, bytes: Uint8Array) {
        mocks.received(begin, bytes);
      }
    },
    getDocument: (options: unknown) => {
      mocks.options = options as typeof mocks.options;
      return {
        promise: mocks.pending ? new Promise(() => {}) : Promise.resolve({ numPages: 3 }),
        destroy: mocks.taskDestroyed,
      };
    },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  mocks.options = undefined;
});

describe("local PDF ranges", () => {
  it("@req DOC-001 reads the requested slice and stops reads and worker on disposal", async () => {
    const file = new File([new Uint8Array(200_000)], "original.pdf");
    const slice = vi.spyOn(file, "slice");
    const pdf = await openPdf(file);
    expect(mocks.options!.disableStream).toBe(true);
    expect(mocks.options!.disableAutoFetch).toBe(true);
    mocks.options!.range.requestDataRange(65_536, 131_072);
    await vi.waitFor(() => expect(mocks.received).toHaveBeenCalledOnce());
    expect(slice).toHaveBeenCalledWith(65_536, 131_072);
    expect(mocks.received.mock.calls[0]![1]).toHaveLength(65_536);
    pdf.destroy();
    expect(mocks.taskDestroyed).toHaveBeenCalledOnce();
    expect(mocks.workerDestroyed).toHaveBeenCalledOnce();
    expect(mocks.terminated).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 cancels a document still opening when the panel closes", async () => {
    mocks.pending = true;
    const controller = new AbortController();
    const pending = openPdf(new File(["test"], "original.pdf"), undefined, controller.signal);
    await vi.waitFor(() => expect(mocks.options).toBeDefined());
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(mocks.taskDestroyed).toHaveBeenCalledOnce();
    expect(mocks.terminated).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 reports a failed slice and closes the document", async () => {
    const file = new File(["test"], "original.pdf");
    vi.spyOn(file, "slice").mockReturnValue({
      arrayBuffer: () => Promise.reject(new Error("read")),
    } as Blob);
    const failed = vi.fn<() => void>();
    await openPdf(file, failed);
    mocks.options!.range.requestDataRange(0, 4);
    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
    expect(mocks.taskDestroyed).toHaveBeenCalledOnce();
    expect(mocks.terminated).toHaveBeenCalledOnce();
  });
});
