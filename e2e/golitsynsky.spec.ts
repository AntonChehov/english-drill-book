import hashes from "../src/domain/books/own-hashes.json" with { type: "json" };
import { golitsynskyFixture } from "./golitsynsky-fixture";
import { expect, test } from "./fixtures";
import { failNextAttempts, refuseAttempts } from "./study";

test.use({ serviceWorkers: "allow" });

test("@req BOOK-001 @req BOOK-002 @req PLAY-022 @req PACK-005 @req PACK-006 @req DOC-001 @req DOC-007 imports original synthetic PDFs, retains references offline and stays within storage budget", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  const exercisesBase64 = Buffer.from(await golitsynskyFixture("exercises")).toString("base64");
  const keysBase64 = Buffer.from(await golitsynskyFixture("keys")).toString("base64");
  await page.addInitScript(
    ({ exercises, keys, expected }) => {
      // The callback is serialized into the browser.
      // oxlint-disable-next-line unicorn/consistent-function-scoping
      const decode = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
      const practice = decode(exercises);
      const answers = decode(keys);
      const digest = crypto.subtle.digest.bind(crypto.subtle);
      crypto.subtle.digest = async (algorithm, data) => {
        const bytes =
          data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        const same = (other: Uint8Array) =>
          bytes.length === other.length && bytes.every((value, index) => value === other[index]);
        const hash = same(practice)
          ? expected.exercises
          : same(answers)
            ? expected.keys
            : undefined;
        return hash
          ? Uint8Array.from(hash.match(/../g)!, (pair) => parseInt(pair, 16)).buffer
          : digest(algorithm, data);
      };
      // Fake handles must retain their method after IndexedDB cloning.
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "isSameEntry", {
        configurable: true,
        value: async function (this: { name: string }, other: { name: string }) {
          return this.name === other.name;
        },
      });
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "getFile", {
        configurable: true,
        value: async function (this: { name: string }) {
          return new File([this.name === "practice.pdf" ? practice : answers], this.name);
        },
      });
      // Fake handle methods survive IndexedDB cloning.
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "queryPermission", {
        configurable: true,
        value: async () => sessionStorage.getItem("pdf-permission") ?? "granted",
      });
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "requestPermission", {
        configurable: true,
        value: async () => {
          const result = sessionStorage.getItem("pdf-next-permission") ?? "denied";
          sessionStorage.setItem("pdf-permission", result);
          return result;
        },
      });
      const names = ["answers.pdf", "practice.pdf", "practice.pdf", "answers.pdf"];
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [{ kind: "file", name: names.shift() }],
      });
    },
    { exercises: exercisesBase64, keys: keysBase64, expected: hashes["golitsynsky-9"] },
  );
  const requests: { method: string; body: string | null; url: string }[] = [];
  page.on("request", (request) =>
    requests.push({ method: request.method(), body: request.postData(), url: request.url() }),
  );
  await refuseAttempts(page);
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const before = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
  await page.getByRole("link", { name: "Библиотека" }).click();
  await page
    .getByRole("button", { name: "Добавить Грамматика. Сборник упражнений (9-е издание)" })
    .click();
  await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toHaveValue(
    "golitsynsky-9",
  );
  await page.getByRole("button", { name: "Выбрать PDF упражнений" }).click();
  await page.getByRole("button", { name: "Выбрать PDF ключей" }).click();
  await page.getByRole("button", { name: "Сохранить выбор" }).click();
  await expect(page.getByRole("alert")).toContainText("Файл не соответствует");
  await expect(page.getByText("Выбор сохранён")).toHaveCount(0);
  await page.getByRole("button", { name: "Выбрать PDF упражнений" }).click();
  await page.getByRole("button", { name: "Выбрать PDF ключей" }).click();
  await page.getByRole("button", { name: "Сохранить выбор" }).click();
  await expect(page.getByText("Выбор сохранён")).toBeVisible();
  await page.getByRole("combobox", { name: "Издание", exact: true }).selectOption("essential-4");
  await expect(page.getByRole("button", { name: "Прочитать и добавить" })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Издание", exact: true }).selectOption("golitsynsky-9");
  const add = page.getByRole("button", { name: "Прочитать и добавить" });
  await add.focus();
  await page.keyboard.press("Enter");
  const success = page.getByRole("status").filter({ hasText: "Книга добавлена" });
  await expect(success.or(page.getByRole("alert"))).toBeVisible({ timeout: 60_000 });
  await expect(success).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeFocused();
  await expect(page.getByText("0 из 567 упражнений сделано")).toBeVisible();
  await expect(
    page
      .getByRole("heading", { level: 3, name: "Грамматика. Сборник упражнений (9-е издание)" })
      .locator("span[lang]"),
  ).toHaveAttribute("lang", "ru");
  const after = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
  expect(after - before).toBeLessThan(5_000_000);
  await page.evaluate(() => {
    const original = File.prototype.slice;
    File.prototype.slice = function (...args) {
      const blob = original.apply(this, args);
      const read = blob.arrayBuffer.bind(blob);
      blob.arrayBuffer = async () => {
        const state = window as unknown as {
          rangeStarted?: boolean;
          rangeFinished?: boolean;
          releaseRange?: () => void;
        };
        state.rangeStarted = true;
        await new Promise<void>((resolve) => (state.releaseRange = resolve));
        const result = await read();
        state.rangeFinished = true;
        return result;
      };
      File.prototype.slice = original;
      return blob;
    };
  });
  await page.getByRole("link", { name: /Раздел 1\./u }).click();
  await page.waitForFunction(() => (window as unknown as { rangeStarted?: boolean }).rangeStarted);
  await page.getByRole("link", { name: "Библиотека" }).click();
  await expect(page).toHaveURL(/#\/library/);
  await page.evaluate(() => (window as unknown as { releaseRange: () => void }).releaseRange());
  await page.waitForFunction(
    () => (window as unknown as { rangeFinished?: boolean }).rangeFinished,
  );
  await page.getByRole("link", { name: /Раздел 1\./u }).click();
  await expect(page.locator(".task").first()).toHaveAttribute("lang", "ru");
  await expect(page.locator(".unit-bar .book")).toHaveAttribute("lang", "ru");
  const exercise = page.locator("#ex-1");
  await expect(exercise.getByRole("button", { name: "Упражнение 1" })).toBeVisible();
  const first = exercise.getByRole("listitem").first();
  const answer = first.getByRole("textbox", { name: /^Пункт 1\./ });
  await answer.fill("fox");
  await exercise.getByRole("button", { name: "Проверить" }).click();
  await expect(first).toContainText("Неверно");
  const keyMenu = first.getByRole("button", { name: "Ключ: пункт 1" });
  await keyMenu.focus();
  await page.keyboard.press("Enter");
  const addAnswer = first.getByRole("button", { name: "Мой ответ верный" });
  await addAnswer.focus();
  await page.keyboard.press("Enter");
  await expect(first).toContainText("Верно");
  await keyMenu.focus();
  await page.keyboard.press("Enter");
  const edit = first.getByRole("button", { name: "Исправить ключ" });
  await edit.focus();
  await page.keyboard.press("Enter");
  const editor = first.getByRole("textbox", { name: "Новый ответ для пункта 1" });
  await expect(editor).toBeFocused();
  await editor.fill("owl [literal]");
  await failNextAttempts(page);
  await first.getByRole("button", { name: "Сохранить" }).click();
  await expect(exercise.getByRole("alert")).toContainText("не удалось сохранить");
  await expect(editor).toHaveValue("owl [literal]");
  await expect(first).toContainText("Верно");
  const secondRow = exercise.getByRole("listitem").nth(1);
  await secondRow.getByRole("button", { name: "Действия: пункт 2" }).click();
  await secondRow.getByRole("button", { name: "Показать ответ" }).click();
  await expect(secondRow).toContainText("Ответ:");
  await expect(editor).toHaveValue("owl [literal]");
  await first.getByRole("button", { name: "Повторить" }).click();
  await expect(first).toContainText("Неверно");
  await expect(editor).toHaveCount(0);
  await keyMenu.click();
  await first.getByRole("button", { name: "Исправить ключ" }).click();
  await editor.fill("bear");
  await failNextAttempts(page);
  await first.getByRole("button", { name: "Сохранить" }).click();
  await expect(first.getByRole("alert")).toContainText("не удалось сохранить");
  await first.getByRole("button", { name: "Отмена" }).click();
  await expect(editor).toHaveCount(0);
  await expect(exercise.getByRole("button", { name: "Повторить" })).toHaveCount(0);
  await context.setOffline(true);
  await page.reload();
  await expect(exercise.getByRole("button", { name: "Упражнение 1" })).toBeVisible();
  await expect(first).toContainText("Неверно");
  await answer.fill("owl [literal]");
  await exercise.getByRole("button", { name: "Проверить" }).click();
  await expect(first).toContainText("Верно");
  await context.setOffline(false);
  const done = exercise.getByRole("button", { name: "Выполнить упражнение" });
  await done.focus();
  await page.keyboard.press("Enter");
  await expect(exercise.getByRole("heading", { level: 3 }).locator(".number")).toBeFocused();
  await page.goto("/#/library");
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  await page.getByRole("button", { name: "Удалить выбор" }).click();
  await expect(page.getByText("Выбор удалён")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("1 из 567 упражнений сделано")).toBeVisible();
  const names = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("english-drill-book");
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
    });
    const transaction = database.transaction("ownBook");
    const result = await new Promise<Record<string, { name: string }>>((resolve, reject) => {
      const request = transaction.objectStore("ownBook").get(["pack", "golitsynsky-9"]);
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
    });
    database.close();
    return [result.exercises?.name, result.keys?.name];
  });
  expect(names).toEqual(["practice.pdf", "answers.pdf"]);
  await page.evaluate(() => sessionStorage.setItem("pdf-permission", "prompt"));
  await page.getByRole("link", { name: /Раздел 1\./u }).click();
  const access = page.getByRole("button", { name: "Разрешить доступ к PDF" });
  await expect(access).toBeVisible();
  await access.click();
  await expect(access).toBeVisible();
  await page.locator("#ex-1").getByRole("button", { name: "Упражнение 1" }).focus();
  await page.keyboard.press("Enter");
  await expect(access).toBeFocused();
  const second = page.locator("#ex-2");
  await second.getByRole("textbox").first().fill("cat");
  await second.getByRole("button", { name: "Проверить" }).click();
  await expect(second).toContainText("верно 1 из 2");
  await page.evaluate(() => sessionStorage.setItem("pdf-next-permission", "granted"));
  await access.focus();
  await page.keyboard.press("Enter");
  await expect(access).toHaveCount(0);
  await expect(page.locator(".pages canvas[data-drawn]").first()).toBeVisible();
  await expect(second).toContainText("верно 1 из 2");
  const numbers = await page
    .locator(".pages li[data-page]")
    .evaluateAll((items) => items.map((item) => Number(item.getAttribute("data-page"))));
  expect(numbers).toEqual([...new Set(numbers)].toSorted((a, b) => a - b));
  expect(numbers).toEqual(Array.from({ length: 69 }, (_, index) => index + 6));
  await second.getByRole("button", { name: "Упражнение 2" }).focus();
  await page.keyboard.press("Enter");
  await expect
    .poll(() =>
      page
        .locator('.pages li[data-page="6"]')
        .evaluate((item) => Math.abs(item.getBoundingClientRect().top)),
    )
    .toBeLessThan(100);
  await page.reload();
  await expect(page.locator("#ex-2")).toContainText("верно 1 из 2");
  expect(requests.every(({ url }) => !url.toLowerCase().includes(".pdf"))).toBe(true);
  expect(requests.every(({ method, body }) => method === "GET" && body === null)).toBe(true);
});
