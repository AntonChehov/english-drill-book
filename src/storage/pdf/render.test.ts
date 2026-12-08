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
  taskDestroyed: vi.fn<() => Promise<void>>(),
  getPage:
    vi.fn<
      (
        number: number,
      ) => Promise<{ getViewport(options: { scale: number }): { width: number; height: number } }>
    >(),
  received: vi.fn<(begin: number, bytes: Uint8Array) => void>(),
  pending: false,
  finishOpening: undefined as undefined | (() => void),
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
        promise: mocks.pending
          ? new Promise((resolve) => {
              mocks.finishOpening = () => resolve({ numPages: 3, getPage: mocks.getPage });
            })
          : Promise.resolve({ numPages: 3, getPage: mocks.getPage }),
        destroy: mocks.taskDestroyed,
      };
    },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  mocks.finishOpening = undefined;
  mocks.options = undefined;
  mocks.taskDestroyed.mockReset().mockResolvedValue();
  mocks.getPage.mockReset().mockResolvedValue({ getViewport: () => ({ width: 10, height: 20 }) });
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
    await vi.waitFor(() => expect(mocks.terminated).toHaveBeenCalledOnce());
    expect(mocks.workerDestroyed).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 cancels a document still opening when the panel closes", async () => {
    mocks.pending = true;
    const controller = new AbortController();
    const pending = openPdf(new File(["test"], "original.pdf"), undefined, controller.signal);
    await vi.waitFor(() => expect(mocks.options).toBeDefined());
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(mocks.taskDestroyed).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(mocks.terminated).toHaveBeenCalledOnce(), { timeout: 2000 });
    expect(mocks.taskDestroyed).not.toHaveBeenCalled();
    expect(mocks.workerDestroyed).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 closes a canceled opening gracefully once the file finishes", async () => {
    mocks.pending = true;
    const controller = new AbortController();
    const pending = openPdf(new File(["test"], "original.pdf"), undefined, controller.signal);
    await vi.waitFor(() => expect(mocks.finishOpening).toBeDefined());
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(mocks.taskDestroyed).not.toHaveBeenCalled();
    mocks.finishOpening!();
    await vi.waitFor(() => expect(mocks.terminated).toHaveBeenCalledOnce());
    expect(mocks.taskDestroyed).toHaveBeenCalledOnce();
    expect(mocks.workerDestroyed).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 settles pending page work before asynchronously stopping the worker", async () => {
    let finishDestroy!: () => void;
    mocks.taskDestroyed.mockReturnValue(
      new Promise((resolve) => {
        finishDestroy = resolve;
      }),
    );
    mocks.getPage.mockReturnValue(new Promise(() => {}));
    const pdf = await openPdf(new File(["test"], "original.pdf"));
    const size = pdf.size(1);
    const draw = pdf.draw(1, document.createElement("canvas"), 100, 1);
    pdf.destroy();
    await expect(size).rejects.toMatchObject({ name: "AbortError" });
    await expect(draw).rejects.toMatchObject({ name: "AbortError" });
    expect(mocks.taskDestroyed).toHaveBeenCalledOnce();
    expect(mocks.workerDestroyed).not.toHaveBeenCalled();
    expect(mocks.terminated).not.toHaveBeenCalled();
    finishDestroy();
    await vi.waitFor(() => expect(mocks.terminated).toHaveBeenCalledOnce());
    expect(mocks.workerDestroyed).toHaveBeenCalledOnce();
  });

  it("@req DOC-001 removes completed local listeners and adds none for demo pages", async () => {
    const add = vi.spyOn(AbortSignal.prototype, "addEventListener");
    const remove = vi.spyOn(AbortSignal.prototype, "removeEventListener");
    const local = await openPdf(new File(["test"], "original.pdf"));
    await local.size(1);
    expect(add).toHaveBeenCalledWith("abort", expect.any(Function), { once: true });
    expect(remove).toHaveBeenCalledWith("abort", add.mock.calls.at(-1)![1]);
    local.destroy();
    add.mockClear();
    const demo = await openPdf(new Uint8Array([1]));
    await demo.size(1);
    expect(add).not.toHaveBeenCalled();
    demo.destroy();
    add.mockRestore();
    remove.mockRestore();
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
    await vi.waitFor(() => expect(mocks.terminated).toHaveBeenCalledOnce());
  });
});
