import { test, expect } from "./fixtures";
import { addDemo } from "./demo";
import { completeInStore, todayCard } from "./study";

test.describe("own book selection", () => {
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
    await expect(page.getByLabel("Издание")).toBeFocused();
    await page.getByRole("button", { name: "Выбрать PDF книги" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("my-original.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Сохранить выбор" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Выбор сохранён" })).toBeVisible();
    await page.getByRole("button", { name: "Закрыть" }).click();
    await expect(action).toBeFocused();
    await page.reload();
    await expect(todayCard(page)).toContainText("сделано 1 из 3");
    await action.click();
    await expect(page.getByText("my-original.pdf")).toBeVisible();
    await page.getByRole("button", { name: "Удалить выбор" }).click();
    await expect(page.getByText("Выбор удалён")).toBeVisible();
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
    await page.getByRole("button", { name: "Добавить свою книгу" }).click();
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
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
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
