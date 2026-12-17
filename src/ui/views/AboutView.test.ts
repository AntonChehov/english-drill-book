// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageError } from "../../storage/db/errors";
import { getStore } from "../storage";
import {
  click,
  flushPromises,
  freshStorage,
  mountApp,
  resetApp,
  textOf,
} from "../testing/study.fixture";

beforeEach(async () => {
  resetApp();
  document.documentElement.removeAttribute("data-theme");
  await freshStorage();
});

afterEach(() => {
  resetApp();
  document.documentElement.removeAttribute("data-theme");
  vi.restoreAllMocks();
});

const choice = (label: string): HTMLInputElement => {
  const found = [...document.querySelectorAll("label")].find((each) => textOf(each) === label);
  return found!.querySelector("input")!;
};

describe("About", () => {
  it("@req PROD-005 offers the three themes with the one applied chosen", async () => {
    await mountApp("/about");

    expect(textOf(document.querySelector("h1")!)).toBe("О приложении");
    expect(document.title).toBe("О приложении — English Drill Book");
    expect(document.querySelector('[role="radiogroup"]')).not.toBeNull();
    expect(choice("Как в системе").checked).toBe(true);
    expect(choice("Светлая").checked).toBe(false);
    expect(choice("Тёмная").checked).toBe(false);
  });

  it("@req PROD-005 the theme chosen is applied at once and kept", async () => {
    await mountApp("/about");

    await click(choice("Тёмная"));

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    await vi.waitFor(async () => expect(await (await getStore()).getSetting("theme")).toBe("dark"));

    await click(choice("Светлая"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    await click(choice("Как в системе"));
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    await vi.waitFor(async () =>
      expect(await (await getStore()).getSetting("theme")).toBe("system"),
    );
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it("@req DATA-004 a theme the store refuses holds until the page is closed, and the failure is said", async () => {
    const store = await getStore();
    vi.spyOn(store, "putSetting").mockRejectedValueOnce(new StorageError("unavailable"));
    await mountApp("/about");

    await click(choice("Тёмная"));

    await vi.waitFor(() =>
      expect(textOf(document.querySelector('[role="alert"]')!)).toBe(
        "Выбор не удалось сохранить: оформление изменено только до закрытия страницы.",
      ),
    );
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    await click(choice("Светлая"));

    await vi.waitFor(() => expect(document.querySelector('[role="alert"]')).toBeNull());
  });

  describe("@req DATA-007 @req DATA-008 @req DATA-013 transfer controls", () => {
    it("@req DATA-008 opens the hidden picker with a Russian button", async () => {
      await mountApp("/about");
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      const open = vi.spyOn(input, "click").mockImplementation(() => undefined);
      const button = [...document.querySelectorAll("button")].find(
        (item) => textOf(item) === "Выбрать файл",
      )!;
      expect(input.hidden).toBe(true);
      await click(button);
      expect(open).toHaveBeenCalledOnce();
    });

    it("reports an export failure and allows retry", async () => {
      const store = await getStore();
      vi.spyOn(store, "exportProgress").mockRejectedValueOnce(new Error("disk"));
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:progress");
      await mountApp("/about");
      const button = [...document.querySelectorAll("button")].find(
        (item) => textOf(item) === "Экспорт данных",
      )!;
      await click(button);
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain("Не удалось подготовить данные"),
      );
      await click(button);
      await vi.waitFor(() => expect(document.querySelector("a[download]")).not.toBeNull());
      expect(document.body.textContent).toContain("Файл можно отправить любым удобным способом");
    });

    it("@req DATA-007 does not create a backup URL after leaving the screen", async () => {
      const store = await getStore();
      const data = await store.exportProgress();
      let release!: (snapshot: typeof data) => void;
      const pending = new Promise<typeof data>((resolve) => {
        release = resolve;
      });
      vi.spyOn(store, "exportProgress").mockReturnValue(pending);
      const create = vi.spyOn(URL, "createObjectURL");
      const { router } = await mountApp("/about");
      const button = [...document.querySelectorAll("button")].find(
        (item) => textOf(item) === "Экспорт данных",
      )!;
      await click(button);
      await vi.waitFor(() => expect(store.exportProgress).toHaveBeenCalledOnce());
      await router.push("/");
      release(data);
      await vi.waitFor(() =>
        expect(document.querySelector("h1")?.textContent).toBe("English Drill Book"),
      );
      await flushPromises();
      expect(create).not.toHaveBeenCalled();
    });

    it("@req DATA-008 freezes the settings choice while import is in flight", async () => {
      const store = await getStore();
      const data = { ...(await store.exportProgress()), settings: { theme: "dark" as const } };
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const importProgress = store.importProgress.bind(store);
      const imported = vi.spyOn(store, "importProgress").mockImplementation(async (...args) => {
        await pending;
        return importProgress(...args);
      });
      await mountApp("/about");
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [new File([JSON.stringify(data)], "progress.json")],
      });
      const settings = [...document.querySelectorAll("label")]
        .find((label) => textOf(label).includes("Импортировать настройки"))!
        .querySelector("input")!;
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() => expect(imported).toHaveBeenCalledOnce());
      expect(settings.disabled).toBe(true);
      settings.checked = true;
      settings.dispatchEvent(new Event("change"));
      release();
      await vi.waitFor(() => expect(document.body.textContent).toContain("Новых данных нет"));
      expect(imported).toHaveBeenCalledWith(data, false);
      expect(document.documentElement.getAttribute("data-theme")).not.toBe("dark");
      expect(await store.getSetting("theme")).toBeUndefined();
      expect(settings.disabled).toBe(false);
    });

    it("@req DATA-008 @req PROD-005 applies later theme choices after a settings import", async () => {
      const store = await getStore();
      const data = { ...(await store.exportProgress()), settings: { theme: "dark" as const } };
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const importProgress = store.importProgress.bind(store);
      const imported = vi.spyOn(store, "importProgress").mockImplementation(async (...args) => {
        await pending;
        return importProgress(...args);
      });
      await mountApp("/about");
      choice("Импортировать настройки").click();
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, "files", {
        value: [new File([JSON.stringify(data)], "progress.json")],
      });
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() => expect(imported).toHaveBeenCalledOnce());
      expect(choice("Светлая").disabled).toBe(true);
      release();
      await vi.waitFor(() => expect(choice("Тёмная").checked).toBe(true));
      expect(await store.getSetting("theme")).toBe("dark");
      await click(choice("Светлая"));
      await vi.waitFor(async () => expect(await store.getSetting("theme")).toBe("light"));
      expect(document.documentElement.dataset["theme"]).toBe("light");
      expect(choice("Светлая").checked).toBe(true);

      const focused = vi.fn<() => void>();
      window.addEventListener("focus", focused);
      try {
        choice("Импортировать настройки").click();
        input.dispatchEvent(new Event("change"));
        await vi.waitFor(() => expect(document.body.textContent).toContain("Новых данных нет"));
        expect(focused).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener("focus", focused);
      }
    });

    it.each([
      ["{", "Файл повреждён или не в формате JSON."],
      ["{}", "Это не файл экспорта прогресса."],
      ['{"kind":"export","formatVersion":9}', "Эта версия файла не поддерживается."],
      ['{"kind":"export","formatVersion":1}', "В файле отсутствуют или повреждены данные."],
      [
        '{"kind":"export","formatVersion":1,"exportedAt":"2026-02-30T00:00:00Z","attempts":[],"days":{}}',
        "В файле есть недопустимая дата.",
      ],
    ])(
      "@req DATA-008 explains a rejected import after returning to About (%#)",
      async (file, message) => {
        const store = await getStore();
        const imported = vi.spyOn(store, "importProgress");
        const { router } = await mountApp("/about");
        const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
        Object.defineProperty(input, "files", {
          configurable: true,
          value: [new File([file], "bad.json")],
        });
        input.dispatchEvent(new Event("change"));
        await vi.waitFor(() => expect(document.body.textContent).toContain(message));
        await router.push("/");
        await router.push("/about");
        expect(document.body.textContent).toContain(message);
        expect(imported).not.toHaveBeenCalled();
      },
    );

    it("@req DATA-008 waits for the current import after returning to About", async () => {
      const store = await getStore();
      const data = { ...(await store.exportProgress()), days: { "2026-11-13": ["reading"] } };
      let finishFirst!: () => void;
      const imported = vi.spyOn(store, "importProgress").mockImplementationOnce(
        () =>
          new Promise<boolean>((_, reject) => {
            finishFirst = () => reject(new Error("disk"));
          }),
      );
      const { router } = await mountApp("/about");
      const selectBackup = () => {
        const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
        Object.defineProperty(input, "files", {
          value: [new File([JSON.stringify(data)], "progress.json")],
        });
        input.dispatchEvent(new Event("change"));
      };
      selectBackup();
      await vi.waitFor(() => expect(imported).toHaveBeenCalledOnce());
      await router.push("/");
      await router.push("/about");
      const picker = [...document.querySelectorAll("button")].find(
        (button) => textOf(button) === "Выбрать файл",
      )!;
      expect(picker.disabled).toBe(true);
      finishFirst();
      await vi.waitFor(() => expect(picker.disabled).toBe(false));
      expect(document.body.textContent).toContain("Не удалось импортировать данные");
      selectBackup();
      await vi.waitFor(() => expect(document.body.textContent).toContain("Данные импортированы"));
      expect(document.body.textContent).not.toContain("Не удалось импортировать данные");
    });

    it("@req DATA-008 retries a failed import and applies opted-in settings", async () => {
      const store = await getStore();
      const data = { ...(await store.exportProgress()), settings: { theme: "dark" as const } };
      const imported = vi.spyOn(store, "importProgress").mockRejectedValueOnce(new Error("disk"));
      await mountApp("/about");
      const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [new File([JSON.stringify(data)], "progress.json")],
      });
      const settings = [...document.querySelectorAll("label")]
        .find((label) => textOf(label).includes("Импортировать настройки"))!
        .querySelector("input")!;
      await click(settings);
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() =>
        expect(document.body.textContent).toContain(
          "Не удалось импортировать данные. Попробуйте ещё раз.",
        ),
      );
      expect(document.documentElement.getAttribute("data-theme")).not.toBe("dark");
      input.dispatchEvent(new Event("change"));
      await vi.waitFor(() => expect(document.body.textContent).toContain("Данные импортированы"));
      expect(imported).toHaveBeenLastCalledWith(data, true);
      expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    });

    it("@req DATA-014 checks the browser again on visiting export", async () => {
      const descriptor = Object.getOwnPropertyDescriptor(navigator, "storage");
      Object.defineProperty(navigator, "storage", {
        configurable: true,
        value: { persisted: async () => true },
      });
      try {
        await mountApp("/about");
        await vi.waitFor(() =>
          expect(document.body.textContent).not.toContain("Регулярно экспортируйте данные"),
        );
      } finally {
        if (descriptor) Object.defineProperty(navigator, "storage", descriptor);
        else Reflect.deleteProperty(navigator, "storage");
      }
    });
  });
});

describe("an address with nothing at it", () => {
  it("@req PROD-011 says so and leads to the start screen, with the frame still there", async () => {
    const { router } = await mountApp("/no/such/page");

    expect(textOf(document.querySelector("h1")!)).toBe("Страница не найдена");
    expect(document.title).toBe("Страница не найдена — English Drill Book");
    expect(document.querySelectorAll("nav a").length).toBeGreaterThan(0);

    const home = [...document.querySelectorAll("main a")].find(
      (each) => textOf(each) === "На главную",
    ) as HTMLElement;
    await click(home);

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/"));
  });
});
