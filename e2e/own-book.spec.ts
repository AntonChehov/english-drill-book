import { test, expect } from "./fixtures";
import { addDemo, drillsPdf } from "./demo";
import { completeInStore, todayCard } from "./study";
import hashes from "../src/domain/books/own-hashes.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.addInitScript((expected: string | null) => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (algorithm, data) => {
      const bytes =
        data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      if (expected && new TextDecoder().decode(bytes) === "original fixture") {
        return Uint8Array.from(expected.match(/../g)!, (pair) => parseInt(pair, 16)).buffer;
      }
      return digest(algorithm, data);
    };
    // The fake handles survive IndexedDB cloning; their test-only method must survive too.
    // eslint-disable-next-line no-extend-native
    Object.defineProperty(Object.prototype, "isSameEntry", {
      configurable: true,
      value: async function (this: { name: string }, other: { name: string }) {
        return this.name === other.name;
      },
    });
    // eslint-disable-next-line no-extend-native
    Object.defineProperty(Object.prototype, "getFile", {
      configurable: true,
      value: async function (this: { name: string }) {
        return new File(
          [this.name === "wrong.pdf" ? "wrong fixture" : "original fixture"],
          this.name,
        );
      },
    });
  }, hashes["essential-4"].book);
});

test.describe("own book selection", () => {
  test("@req PROD-002 @req PACK-005 library refresh keeps focus in the open form", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", { value: async () => [] });
      const original = IDBObjectStore.prototype.getAll;
      IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args) {
        const request = original.apply(this, args);
        if (this.name === "packs") {
          this.transaction.addEventListener("complete", () => {
            const state = window as unknown as { libraryRefreshes?: number };
            state.libraryRefreshes = (state.libraryRefreshes ?? 0) + 1;
          });
        }
        return request;
      };
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Добавить свою книгу" }).click();
    const select = page.getByRole("combobox", { name: "Издание", exact: true });
    const choose = page.getByRole("button", { name: "Выбрать PDF книги" });
    for (const control of [select, choose]) {
      await control.focus();
      const count = await page.evaluate(
        () => (window as unknown as { libraryRefreshes?: number }).libraryRefreshes ?? 0,
      );
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { libraryRefreshes?: number }).libraryRefreshes ?? 0,
          ),
        )
        .toBeGreaterThan(count);
      await expect(control).toBeFocused();
    }
  });

  test("@req PROD-002 @req PROD-007 @req DATA-001 @req PACK-005 keyboard selection preserves demo and progress without sending learner data", async ({
    page,
  }) => {
    const requests: { url: string; method: string; body: string | null }[] = [];
    page.on("request", (request) =>
      requests.push({ url: request.url(), method: request.method(), body: request.postData() }),
    );
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [{ kind: "file", name: "my-original.pdf" }],
      });
    });
    await addDemo(page);
    await completeInStore(page, ["demo-course/1.1"]);
    const action = page.getByRole("button", { name: "Добавить свою книгу" });
    await action.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Выбрать PDF книги" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("my-original.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Сохранить выбор" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Выбор сохранён" })).toBeVisible();
    await page.getByRole("button", { name: "Закрыть" }).click();
    await expect(action).toBeFocused();
    await page.reload();
    await page.getByRole("link", { name: "Сегодня" }).click();
    await expect(todayCard(page)).toContainText("сделано 1 из 3");
    await action.click();
    await expect(page.getByText("my-original.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Удалить выбор" }).click();
    await expect(page.getByText("Выбор удалён")).toBeVisible();
    await page.getByRole("link", { name: "Сегодня" }).click();
    await expect(todayCard(page)).toContainText("сделано 1 из 3");
    expect(
      requests.every(
        (request) =>
          request.method === "GET" && request.body === null && !request.url.includes("my-original"),
      ),
    ).toBe(true);
  });

  test("@req PROD-002 unsupported browser explains availability and keeps demo", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", { value: undefined });
    });
    await page.goto("/");
    await expect(
      page.getByText("Выбор файлов доступен в Chrome и Edge на компьютере."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Попробовать демо" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Добавить свою книгу" })).toHaveCount(0);
  });
});

test("@req BOOK-001 catalogue refresh preserves controls and the form invoker", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { value: async () => [] });
    const getAll = IDBObjectStore.prototype.getAll;
    IDBObjectStore.prototype.getAll = function (this: IDBObjectStore, ...args) {
      const request = getAll.apply(this, args);
      if (this.name === "packs") {
        this.transaction.addEventListener("complete", () => {
          const state = window as unknown as { refreshes?: number };
          state.refreshes = (state.refreshes ?? 0) + 1;
        });
      }
      return request;
    };
  });
  await addDemo(page);
  await page.getByRole("link", { name: "Библиотека" }).click();
  const add = page.getByRole("button", {
    name: "Добавить Essential Grammar in Use (4-е издание)",
  });
  const study = page.getByRole("link", { name: /Раздел 1\./ }).first();
  const refresh = async () => {
    const count = await page.evaluate(
      () => (window as unknown as { refreshes?: number }).refreshes ?? 0,
    );
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { refreshes?: number }).refreshes ?? 0))
      .toBeGreaterThan(count);
  };
  for (const control of [add, study]) {
    await control.focus();
    await refresh();
    await expect(control).toBeFocused();
  }
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeFocused();
  await refresh();
  await page.getByRole("button", { name: "Закрыть" }).press("Enter");
  await expect(add).toBeFocused();
});

test("@req BOOK-001 @req PROD-007 demo actions hand off focus without stealing it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    type State = { holdRemoval?: boolean; removalStarted?: boolean };
    const state = window as unknown as State;
    const remove = IDBObjectStore.prototype.delete;
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key) {
      const result = remove.call(this, key);
      if (this.name === "packs" && state.holdRemoval && !state.removalStarted) {
        state.removalStarted = true;
        const keepAlive = () => {
          if (state.holdRemoval) get.call(this, key).addEventListener("success", keepAlive);
        };
        keepAlive();
      }
      return result;
    };
  });
  await page.goto("/#/library");
  const offer = page.getByRole("button", { name: "Попробовать демо" });
  const added = page.getByRole("heading", { name: "Демо-книги добавлены" });
  await offer.focus();
  await page.keyboard.press("Enter");
  await expect(added).toBeFocused();
  await page.getByRole("button", { name: "Убрать демо" }).click();
  const confirm = page.getByRole("button", { name: "Да, убрать" });
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(offer).toBeFocused();

  let release!: () => void;
  let requested!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  const started = new Promise<void>((resolve) => (requested = resolve));
  await page.route(drillsPdf, async (route) => {
    requested();
    await held;
    await route.continue();
  });
  await offer.focus();
  await page.keyboard.press("Enter");
  await started;
  const navigation = page.getByRole("link", { name: "Темы", exact: true });
  await navigation.focus();
  release();
  await expect(added).toBeVisible();
  await expect(navigation).toBeFocused();

  await page.getByRole("button", { name: "Убрать демо" }).click();
  await page.evaluate(() => {
    (window as unknown as { holdRemoval: boolean }).holdRemoval = true;
  });
  await confirm.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => (window as unknown as { removalStarted?: boolean }).removalStarted,
  );
  await navigation.focus();
  await page.evaluate(() => {
    (window as unknown as { holdRemoval: boolean }).holdRemoval = false;
  });
  await expect(offer).toBeVisible();
  await expect(navigation).toBeFocused();
});

test("@req PACK-007 @req PROD-007 failed demo removal keeps focus for Enter retry", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const remove = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key) {
      const result = remove.call(this, key);
      const state = window as unknown as { failDemoRemoval?: boolean };
      if (this.name === "packs" && state.failDemoRemoval) {
        state.failDemoRemoval = false;
        queueMicrotask(() => this.transaction.abort());
      }
      return result;
    };
  });
  await addDemo(page);
  await page.getByRole("link", { name: "Библиотека" }).click();
  await page.getByRole("button", { name: "Убрать демо" }).click();
  await page.evaluate(() => {
    (window as unknown as { failDemoRemoval: boolean }).failDemoRemoval = true;
  });
  const confirm = page.getByRole("button", { name: "Да, убрать" });
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Демо не удалось убрать");
  await expect(confirm).toBeFocused();
  await expect(page.getByRole("heading", { name: "Демо-книги добавлены" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Попробовать демо" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Демо-книги добавлены" })).toHaveCount(0);
});

test("@req BOOK-014 @req PROD-002 unsupported catalogue offers the demo pair @demo", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { value: undefined });
  });
  await page.goto("/#/library");
  await expect(
    page.getByText(
      "Этот браузер не может сохранить доступ к файлам. Добавить свои книги можно в Chrome или Edge на компьютере.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Добавить / })).toHaveCount(0);
  await expect(page.getByRole("region", { name: /Грамматика\. Сборник упражнений/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Попробовать демо" }).click();
  await expect(
    page.getByRole("heading", { name: "Everyday Grammar: A Demo Course" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Everyday Grammar: Demo Drills" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Попробовать демо" })).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Everyday Grammar: A Demo Course" }),
  ).toBeVisible();
});

test.describe("own selection offline", () => {
  test.use({ serviceWorkers: "allow" });
  test("@req PROD-003 @req PACK-005 saved names return after an offline reload", async ({
    page,
    context,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [{ kind: "file", name: "offline-original.pdf" }],
      });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Добавить свою книгу" }).click();
    await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
    await page.getByRole("button", { name: "Сохранить выбор" }).click();
    await expect(page.getByText("Выбор сохранён")).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("offline-original.pdf")).toBeVisible();
  });
});

test("@req DATA-004 @req PACK-005 a replacement removes the saved confirmation and rejects non-PDF files", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const names = ["first.pdf", "package.json", "second.PDF"];
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => [{ kind: "file", name: names.shift() }],
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  const choose = page.getByRole("button", { name: "Выбрать PDF книги" });
  await choose.click();
  await page.getByRole("button", { name: "Сохранить выбор" }).click();
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await choose.click();
  await expect(page.getByRole("alert")).toContainText("Выберите файл PDF");
  await expect(page.getByText("first.pdf")).toBeVisible();
  await choose.click();
  await expect(page.getByText("second.PDF")).toBeVisible();
  await expect(page.getByText("Выбор сохранён")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("first.pdf")).toBeVisible();
});

test("@req PROD-007 @req DATA-004 focus returns after a save and after an aborted transaction so Enter retries", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => [{ kind: "file", name: "original.pdf" }],
    });
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      this: IDBObjectStore,
      ...args: [unknown, IDBValidKey?]
    ) {
      const result = put.apply(this, args);
      const state = window as unknown as { abortOwnWrite?: boolean };
      if (this.name === "ownBook" && state.abortOwnWrite) {
        state.abortOwnWrite = false;
        queueMicrotask(() => this.transaction.abort());
      }
      return result;
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
  const save = page.getByRole("button", { name: "Сохранить выбор" });
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await expect(save).toBeFocused();
  await page.evaluate(() => {
    (window as unknown as { abortOwnWrite: boolean }).abortOwnWrite = true;
  });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Не удалось сохранить");
  await expect(save).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await expect(save).toBeFocused();
});

test("@req PROD-007 @req DATA-004 failed reads and deletes retain focus for Enter retry without stealing focus", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => [{ kind: "file", name: "original.pdf" }],
    });
    type State = {
      mode?: "abort" | "hold";
      holding?: boolean;
      pending?: boolean;
      pendingTx?: IDBTransaction;
    };
    const state = window as unknown as State;
    const get = IDBObjectStore.prototype.get;
    const remove = IDBObjectStore.prototype.delete;
    function control(store: IDBObjectStore) {
      if (store.name !== "ownBook" || !state.mode) return;
      const mode = state.mode;
      state.mode = undefined;
      if (mode === "abort") queueMicrotask(() => store.transaction.abort());
      else {
        state.holding = true;
        state.pending = true;
        state.pendingTx = store.transaction;
        const keepAlive = () => {
          if (state.holding) get.call(store, "selection").addEventListener("success", keepAlive);
        };
        keepAlive();
      }
    }
    IDBObjectStore.prototype.get = function (this: IDBObjectStore, key) {
      const result = get.call(this, key);
      control(this);
      return result;
    };
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key) {
      const result = remove.call(this, key);
      control(this);
      return result;
    };
  });
  const mode = (value: "abort" | "hold") =>
    page.evaluate((next) => {
      Object.assign(window, { mode: next, pending: false });
    }, value);
  const release = () => page.evaluate(() => Object.assign(window, { holding: false }));
  const waitForPending = () =>
    page.waitForFunction(() => (window as unknown as { pending: boolean }).pending);
  const abortPending = () =>
    page.evaluate(() => {
      (window as unknown as { pendingTx: IDBTransaction }).pendingTx.abort();
    });
  const navigation = page.getByRole("link", { name: "Сегодня" });
  await page.goto("/#/library");
  const open = page.getByRole("button", { name: "Добавить свою книгу" });
  await mode("abort");
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Не удалось прочитать выбор");
  await expect(open).toBeFocused();
  await mode("hold");
  await page.keyboard.press("Enter");
  await waitForPending();
  await navigation.focus();
  await abortPending();
  await expect(page.getByRole("alert")).toContainText("Не удалось прочитать выбор");
  await expect(navigation).toBeFocused();
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
  const save = page.getByRole("button", { name: "Сохранить выбор" });
  await save.click();
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  const clear = page.getByRole("button", { name: "Удалить выбор" });
  await mode("abort");
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Не удалось удалить выбор");
  await expect(clear).toBeFocused();
  await mode("hold");
  await page.keyboard.press("Enter");
  await waitForPending();
  await navigation.focus();
  await abortPending();
  await expect(page.getByRole("alert")).toContainText("Не удалось удалить выбор");
  await expect(navigation).toBeFocused();
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Выбор удалён")).toBeVisible();
  await expect(save).toBeFocused();
  await page.getByRole("button", { name: "Закрыть" }).click();
  await mode("hold");
  await open.focus();
  await page.keyboard.press("Enter");
  await waitForPending();
  await navigation.focus();
  await release();
  await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeVisible();
  await expect(navigation).toBeFocused();
  await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
  await save.click();
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await mode("hold");
  await clear.focus();
  await page.keyboard.press("Enter");
  await waitForPending();
  await navigation.focus();
  await release();
  await expect(page.getByText("Выбор удалён")).toBeVisible();
  await expect(navigation).toBeFocused();
});

test("@req BOOK-001 @req BOOK-002 @req PACK-006 refuses a replacement and allows keyboard recovery", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const names = ["first.pdf", "wrong.pdf", "correct.pdf"];
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => {
        const index = Number(sessionStorage.getItem("fixtureIndex") ?? "0");
        sessionStorage.setItem("fixtureIndex", String(index + 1));
        return [{ kind: "file", name: names[index] }];
      },
    });
  });
  await addDemo(page);
  await completeInStore(page, ["demo-course/1.1"]);
  await page.getByRole("link", { name: "Библиотека" }).click();
  await page
    .getByRole("button", { name: "Добавить Essential Grammar in Use (4-е издание)" })
    .click();
  const choose = page.getByRole("button", { name: "Выбрать PDF книги" });
  const save = page.getByRole("button", { name: "Сохранить выбор" });
  await choose.click();
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await choose.click();
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("не удалось прочитать текст");
  await expect(page.getByText("Не добавлена").first()).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Сегодня" }).click();
  await expect(todayCard(page)).toContainText("сделано 1 из 3");
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  await expect(page.getByText("first.pdf")).toBeVisible();
  await choose.focus();
  await page.keyboard.press("Enter");
  await save.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await page.reload();
  await expect(page.getByText("correct.pdf")).toBeVisible();
});
