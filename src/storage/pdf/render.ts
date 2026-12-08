// Draws the pages of a PDF on canvases. pdf.js is loaded on demand, as for reading text, and its
// worker is started by the app (`text.ts`), so a worker that did not arrive fails only this attempt
// and a later one can succeed.

import type { PDFPageProxy } from "pdfjs-dist";
import { loadPdfLibrary, startWorker } from "./text";

/** The size of a page at 100 %, in CSS pixels. */
export interface PageSize {
  readonly width: number;
  readonly height: number;
}

/** An opened PDF whose pages can be drawn; open as long as the app may show it. */
export interface PdfPages {
  /** The number of pages. */
  readonly count: number;
  /** The size of page `number` (from 1). */
  size(number: number): Promise<PageSize>;
  /**
   * Draws page `number` on `canvas`, `width` CSS pixels wide at the device's `ratio` of pixels.
   * With `text`, the page's text is laid in it, transparent over the canvas, for selecting and
   * copying. Settles when the page is drawn; rejects when `signal` aborts first.
   */
  draw(
    number: number,
    canvas: HTMLCanvasElement,
    width: number,
    ratio: number,
    signal?: AbortSignal,
    text?: HTMLElement,
  ): Promise<void>;
  /** Closes the document and stops its worker. */
  destroy(): void;
}

/**
 * Lays the text of `page` in `container` at `scale` CSS pixels per unit of the page, the layer of
 * pdf.js; what was laid before is replaced. The layer's rules are in `PagesPanel.vue`.
 */
async function layText(
  pdfjs: typeof import("pdfjs-dist"),
  page: PDFPageProxy,
  container: HTMLElement,
  scale: number,
  signal?: AbortSignal,
): Promise<void> {
  const textContentSource = await page.getTextContent();
  signal?.throwIfAborted();
  container.replaceChildren();
  container.style.setProperty("--total-scale-factor", String(scale));
  container.style.setProperty("--scale-round-x", "1px");
  container.style.setProperty("--scale-round-y", "1px");
  const layer = new pdfjs.TextLayer({
    textContentSource,
    container,
    viewport: page.getViewport({ scale }),
  });
  const cancel = () => layer.cancel();
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    await layer.render();
  } finally {
    signal?.removeEventListener("abort", cancel);
  }
}

/**
 * Opens the PDF in `data` for drawing; the buffer is handed over. Throws `PdfLibraryLoadError`
 * when the library or its worker cannot be loaded, and pdf.js's own error when the file cannot be
 * read.
 */
export async function openPdf(
  data: Uint8Array | File,
  onReadFailure?: () => void,
  lifecycleSignal?: AbortSignal,
): Promise<PdfPages> {
  lifecycleSignal?.throwIfAborted();
  const pdfjs = await loadPdfLibrary();
  const port = await startWorker();
  if (lifecycleSignal?.aborted) {
    port.terminate();
    lifecycleSignal.throwIfAborted();
  }
  // The types of pdf.js 6.5 declare `port` as null only; the code takes a Worker there.
  const worker = new pdfjs.PDFWorker({ port: port as unknown as null });
  const file = data instanceof File ? data : undefined;
  const closed = new AbortController();
  // PDF.js has no range-error callback; abort waiting work when a local read fails.
  const range =
    file !== undefined
      ? new (class extends pdfjs.PDFDataRangeTransport {
          private stopped = false;
          constructor() {
            super(file!.size, null);
          }
          override requestDataRange(begin: number, end: number) {
            void file!
              .slice(begin, end)
              .arrayBuffer()
              .then(
                (buffer) => {
                  if (!this.stopped) this.onDataRange(begin, new Uint8Array(buffer));
                },
                (error: unknown) => {
                  if (this.stopped) return;
                  onReadFailure?.();
                  stop(error);
                },
              );
          }
          override abort() {
            this.stopped = true;
          }
        })()
      : undefined;
  function wait<T>(work: Promise<T>): Promise<T> {
    if (!range) return work;
    if (closed.signal.aborted) {
      void work.catch(() => undefined);
      return Promise.reject(closed.signal.reason);
    }
    return new Promise<T>((resolve, reject) => {
      const abort = () => reject(closed.signal.reason);
      closed.signal.addEventListener("abort", abort, { once: true });
      work.then(
        (value) => {
          closed.signal.removeEventListener("abort", abort);
          resolve(value);
        },
        (error: unknown) => {
          closed.signal.removeEventListener("abort", abort);
          reject(error);
        },
      );
    });
  }
  const task = pdfjs.getDocument({
    ...(range
      ? { range, disableStream: true, disableAutoFetch: true }
      : { data: data as Uint8Array }),
    worker,
    verbosity: 0,
    useWasm: false,
    enableXfa: false,
    disableWorkerRendering: true,
  });
  let stopped = false;
  let opening = true;
  void task.promise.then(
    () => (opening = false),
    () => (opening = false),
  );
  const stop = (reason: unknown = new DOMException("Closed", "AbortError")) => {
    if (stopped) return;
    stopped = true;
    lifecycleSignal?.removeEventListener("abort", abort);
    closed.abort(reason);
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const dispose = (force = false) => {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      range?.abort();
      if (force) {
        // The dedicated port is gone; task.destroy() would wait for a reply it cannot receive.
        worker.destroy();
        port.terminate();
        return;
      }
      // PDF.js must receive the worker's termination reply before the port is stopped.
      void task
        .destroy()
        .catch(() => undefined)
        .finally(() => {
          worker.destroy();
          port.terminate();
        });
    };
    if (range && opening) {
      // PDF.js can throw in its worker if terminated during startup; bound the wait for a stalled file.
      timer = setTimeout(() => dispose(true), 1000);
      void task.promise.then(
        () => dispose(),
        () => dispose(),
      );
    } else dispose();
  };
  const abort = () => stop(lifecycleSignal?.reason);
  lifecycleSignal?.addEventListener("abort", abort, { once: true });
  if (lifecycleSignal?.aborted) abort();
  let document: Awaited<typeof task.promise>;
  try {
    document = await wait(task.promise);
  } catch (error) {
    stop(error);
    throw error;
  }

  return {
    count: document.numPages,

    async size(number) {
      const { width, height } = (await wait(document.getPage(number))).getViewport({ scale: 1 });
      return { width, height };
    },

    async draw(number, canvas, width, ratio, signal, text) {
      signal?.throwIfAborted();
      const page = await wait(document.getPage(number));
      signal?.throwIfAborted();
      const pageWidth = page.getViewport({ scale: 1 }).width;
      const scale = (width * ratio) / pageWidth;
      const viewport = page.getViewport({ scale });
      // Drawn off screen first, so the canvas never shows a half-drawn or blank page.
      const drawing = canvas.ownerDocument.createElement("canvas");
      drawing.width = Math.floor(viewport.width);
      drawing.height = Math.floor(viewport.height);
      const render = page.render({ canvas: drawing, viewport });
      const cancel = () => render.cancel();
      signal?.addEventListener("abort", cancel, { once: true });
      try {
        await wait(render.promise);
      } finally {
        signal?.removeEventListener("abort", cancel);
      }
      canvas.width = drawing.width;
      canvas.height = drawing.height;
      canvas.getContext("2d")?.drawImage(drawing, 0, 0);
      if (text) await wait(layText(pdfjs, page, text, width / pageWidth, signal));
    },

    destroy: () => stop(),
  };
}
