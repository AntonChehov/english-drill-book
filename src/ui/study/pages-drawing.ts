// Drawing the pages of a panel: each on its canvas at the panel's width times the zoom and at the
// device's pixel ratio, when it comes near the viewport, and again when the width or zoom changes.

import { nextTick, onMounted, onUnmounted, ref, shallowRef, type ShallowRef } from "vue";
import type { Pack } from "../../domain/packs/types";
import { openPdf } from "../../storage/pdf/render";
import { getStore } from "../storage";
import { bookOf, localPageRole, PagesError, type PagesFailure, type PdfPages } from "./pages";

/** How long after the last change of the panel's width the pages are drawn again. */
const REDRAW_DELAY = 100;

interface Drawn {
  readonly pack: Pack;
  /** The unit's own pages: their sizes are read when the book opens. */
  readonly pages: readonly number[];
  /** The zoom, as a multiple of the panel's width. */
  readonly zoom: number;
}

/** Draws the pages of `source` on the canvases put in place by `setCanvas`, `view` being their panel. */
export function usePageDrawing(source: Drawn, view: Readonly<ShallowRef<HTMLElement | null>>) {
  const book = shallowRef<PdfPages>();
  const failure = ref<PagesFailure>();
  /** Page → its width divided by its height, once read. */
  const ratios = ref(new Map<number, number>());
  const drawn = ref(new Set<number>());
  const canvases = new Map<number, HTMLCanvasElement>();
  const layers = new Map<number, HTMLElement>();
  const near = new Set<number>();
  const drawing = new Map<number, AbortController>();
  /** The panel's width in CSS pixels; a page is drawn `zoom` times as wide. */
  let width = 0;
  let observer: IntersectionObserver | undefined;
  let resizer: ResizeObserver | undefined;
  let redrawTimer: ReturnType<typeof setTimeout> | undefined;
  type ReadHandle = FileSystemFileHandle & {
    queryPermission(options: { mode: "read" }): Promise<PermissionState>;
    requestPermission(options: { mode: "read" }): Promise<PermissionState>;
  };
  const localRole = localPageRole(source.pack);
  let handle: ReadHandle | undefined;
  let generation = 0;
  let disposed = false;
  let opening: AbortController | undefined;

  async function draw(page: number) {
    const pdf = book.value;
    const canvas = canvases.get(page);
    if (pdf === undefined || canvas === undefined || width === 0) return;
    drawing.get(page)?.abort();
    const controller = new AbortController();
    drawing.set(page, controller);
    // On a dense screen a page not shown yet is drawn twice: first at one pixel per CSS pixel, a
    // quarter of the work, so it appears at once, then sharp over it.
    const ratio = window.devicePixelRatio || 1;
    const passes = ratio > 1 && !drawn.value.has(page) ? [1, ratio] : [ratio];
    try {
      for (const pass of passes) {
        // The text is laid once, with the sharp pass: it is the last.
        const text = pass === passes.at(-1) ? layers.get(page) : undefined;
        await pdf.draw(
          page,
          canvas,
          Math.round(width * source.zoom),
          pass,
          controller.signal,
          text,
        );
        if (controller.signal.aborted) return;
        if (!drawn.value.has(page)) {
          drawn.value = new Set(drawn.value).add(page);
          // What the first page of a unit is timed by.
          if (page === source.pages[0]) performance.mark("first-page");
        }
      }
    } catch {
      if (!controller.signal.aborted && !disposed) failure.value = "failed";
    } finally {
      if (drawing.get(page) === controller) drawing.delete(page);
    }
  }

  /** Draws the pages near the viewport again: the panel's width or the zoom changed. */
  function redraw() {
    for (const controller of drawing.values()) controller.abort();
    drawing.clear();
    drawn.value = new Set();
    for (const page of near) void draw(page);
  }

  /** Watches every canvas put in place, so that each is drawn when it comes near the viewport. */
  function observe() {
    observer?.disconnect();
    observer = new IntersectionObserver(
      (changes) => {
        for (const change of changes) {
          const page = Number((change.target as HTMLElement).dataset["page"]);
          if (change.isIntersecting) {
            near.add(page);
            if (!drawn.value.has(page) && !drawing.has(page)) void draw(page);
          } else near.delete(page);
        }
      },
      { rootMargin: "800px 0px" },
    );
    for (const canvas of canvases.values()) observer.observe(canvas.parentElement!);
  }

  /** Learns the proportions of `numbers`, so a page holds its place before it is drawn. */
  async function measure(pdf: PdfPages, numbers: readonly number[]) {
    const sizes = await Promise.all(
      numbers.map(async (page) => [page, await pdf.size(page)] as const),
    );
    const next = new Map(ratios.value);
    for (const [page, { width: w, height: h }] of sizes) next.set(page, w / h);
    ratios.value = next;
  }

  /** Opens the local file for this panel; demo books remain shared by the app. */
  async function open() {
    const current = ++generation;
    opening?.abort();
    opening = undefined;
    failure.value = undefined;
    let pdf: PdfPages | undefined;
    try {
      if (localRole) {
        handle ??= (await (await getStore()).getPackDocuments(source.pack.id))?.[localRole] as
          ReadHandle | undefined;
        if (disposed || current !== generation) return;
        if (!handle) throw new PagesError("missing");
        if (
          handle.queryPermission &&
          (await handle.queryPermission({ mode: "read" })) !== "granted"
        )
          throw new PagesError(localRole === "exercises" ? "permission" : "failed");
        if (disposed || current !== generation) return;
        if (book.value) pdf = book.value;
        else {
          const controller = new AbortController();
          opening = controller;
          pdf = await openPdf(
            await handle.getFile(),
            () => {
              if (!disposed && (current === generation || book.value === pdf)) {
                book.value = undefined;
                failure.value = "failed";
              }
            },
            controller.signal,
          );
          if (opening === controller) opening = undefined;
        }
      } else pdf = await bookOf(source.pack);
      if (disposed || current !== generation) {
        if (localRole && pdf !== book.value) pdf.destroy();
        return;
      }
      book.value = pdf;
      await measure(pdf, source.pages);
      if (disposed || current !== generation) return;
      await nextTick();
      if (!disposed && current === generation) observe();
    } catch (error) {
      if (localRole && pdf && (pdf !== book.value || (!disposed && current === generation))) {
        pdf.destroy();
        if (pdf === book.value) book.value = undefined;
      }
      if (!disposed && current === generation)
        failure.value = error instanceof PagesError ? error.failure : "failed";
    }
  }

  function restoreAccess() {
    // Call requestPermission in the activation handler, before any asynchronous work.
    const requested = handle?.requestPermission({ mode: "read" });
    if (!requested) return;
    void requested.then(
      (result) => {
        if (result === "granted" && !disposed) void open();
      },
      () => undefined,
    );
  }

  function setCanvas(page: number, element: unknown) {
    if (element instanceof HTMLCanvasElement) canvases.set(page, element);
    else canvases.delete(page);
  }

  function setLayer(page: number, element: unknown) {
    if (element instanceof HTMLElement) layers.set(page, element);
    else layers.delete(page);
  }

  onMounted(() => {
    resizer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry?.contentRect.width ?? 0);
      if (next === 0 || Math.abs(next - width) < 2) return;
      const first = width === 0;
      width = next;
      // Drawn for another width: drawn again when near the viewport, once a drag of the border has
      // settled.
      clearTimeout(redrawTimer);
      if (first) redraw();
      else redrawTimer = setTimeout(redraw, REDRAW_DELAY);
    });
    if (view.value) resizer.observe(view.value);
    void open();
  });

  onUnmounted(() => {
    disposed = true;
    generation++;
    opening?.abort();
    if (localRole) book.value?.destroy();
    observer?.disconnect();
    resizer?.disconnect();
    clearTimeout(redrawTimer);
    for (const controller of drawing.values()) controller.abort();
  });

  return {
    book,
    failure,
    ratios,
    drawn,
    open,
    restoreAccess,
    measure,
    observe,
    redraw,
    setCanvas,
    setLayer,
  };
}
