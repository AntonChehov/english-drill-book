// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageError } from "../../storage/db/errors";
import { persistenceNotice } from "../persistence";
import { getStore } from "../storage";
import {
  buttonNamed,
  click,
  exerciseOf,
  fieldOf,
  freshStorage,
  mountApp,
  mountStudy,
  seededStore,
  stubObservers,
  stubScreen,
  textOf,
  type,
} from "../testing/study.fixture";

const originalStorage = Object.getOwnPropertyDescriptor(navigator, "storage");
function storage(value: unknown) {
  Object.defineProperty(navigator, "storage", { configurable: true, value });
}

beforeEach(async () => {
  await freshStorage();
  stubObservers();
  stubScreen(false);
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array([1])));
  await seededStore();
  persistenceNotice.value = false;
});
afterEach(() => {
  if (originalStorage) Object.defineProperty(navigator, "storage", originalStorage);
  else Reflect.deleteProperty(navigator, "storage");
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function check() {
  const exercise = exerciseOf("1.1");
  await type(fieldOf(exercise, "1"), "an original answer");
  await click(buttonNamed("Проверить", exercise));
  return exercise;
}

describe("@req DATA-011 @req DATA-014 persistence after a kept check", () => {
  it.each([true, false])(
    "requests once and remembers result %s across remount",
    async (granted) => {
      const persist = vi.fn<() => Promise<boolean>>().mockResolvedValue(granted);
      storage({ persisted: async () => false, persist });
      const { app } = await mountApp("/study/demo-drills/1");
      await check();
      await vi.waitFor(async () =>
        expect(await (await getStore()).getSetting("storagePersistence")).toBe(
          granted ? "granted" : "not-granted",
        ),
      );
      expect(persist).toHaveBeenCalledTimes(1);
      expect(persistenceNotice.value).toBe(!granted);
      expect(document.body.textContent?.includes("Регулярно экспортируйте данные")).toBe(!granted);
      app.unmount();
      persistenceNotice.value = false;
      await mountApp("/study/demo-drills/1");
      await check();
      await vi.waitFor(() => expect(textOf(exerciseOf("1.1"))).toContain("Неверно"));
      expect(persist).toHaveBeenCalledTimes(1);
      expect(persistenceNotice.value).toBe(false);
    },
  );

  it("announces a delayed denial after leaving Study", async () => {
    let release!: (granted: boolean) => void;
    const pending = new Promise<boolean>((resolve) => {
      release = resolve;
    });
    const persist = vi.fn<() => Promise<boolean>>().mockReturnValue(pending);
    storage({ persisted: async () => false, persist });
    const { router } = await mountApp("/study/demo-drills/1");
    await check();
    await vi.waitFor(() => expect(persist).toHaveBeenCalledOnce());
    await router.push("/");
    expect(document.body.textContent).not.toContain("Регулярно экспортируйте данные");
    release(false);
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Регулярно экспортируйте данные"),
    );
    expect(document.querySelector('[role="status"] a[href*="/about"]')).not.toBeNull();
  });

  it("treats missing API as denied", async () => {
    storage(undefined);
    await mountStudy("/study/demo-drills/1");
    await check();
    await vi.waitFor(() => expect(persistenceNotice.value).toBe(true));
    expect(await (await getStore()).getSetting("storagePersistence")).toBe("not-granted");
  });

  it("does not request when persistence is already granted", async () => {
    const persist = vi.fn<() => Promise<boolean>>();
    storage({ persisted: async () => true, persist });
    await mountStudy("/study/demo-drills/1");
    await check();
    await vi.waitFor(async () =>
      expect(await (await getStore()).getSetting("storagePersistence")).toBe("granted"),
    );
    expect(persist).not.toHaveBeenCalled();
    expect(persistenceNotice.value).toBe(false);
  });

  it("requests after a committed text check", async () => {
    const persist = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);
    storage({ persisted: async () => false, persist });
    await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector<HTMLTextAreaElement>("textarea")!;
    await type(field, "An original answer.");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(persistenceNotice.value).toBe(true));
  });

  it("does not request for a failed write or reveal; retrying a check does", async () => {
    const persist = vi.fn<() => Promise<boolean>>().mockResolvedValue(true);
    storage({ persisted: async () => false, persist });
    await mountStudy("/study/demo-drills/1");
    const store = await getStore();
    const exercise = exerciseOf("1.1");
    await click(buttonNamed("Действия: пункт 1", exercise));
    await click(buttonNamed("Показать ответ", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("Ответ:"));
    vi.spyOn(store, "appendAttempt").mockRejectedValueOnce(new StorageError("quota"));
    await check();
    await vi.waitFor(() => expect(textOf(exercise)).toContain("не хватает места"));
    expect(persist).not.toHaveBeenCalled();
    await click(buttonNamed("Повторить", exercise));
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
  });
});
