import { englishProfile, essentialProfile } from "../src/domain/books/murphy/profiles";
import hashes from "../src/domain/books/own-hashes.json" with { type: "json" };
import { expect, test } from "./fixtures";
import { murphyFixture } from "./murphy-fixture";
import { addDemo } from "./demo";
import { completeInStore } from "./study";

test.use({ serviceWorkers: "allow" });

for (const [profile, count] of [
  [essentialProfile, 454],
  [englishProfile, 549],
] as const) {
  test(`@req BOOK-001 @req BOOK-002 @req BOOK-014 @req PACK-001 @req PACK-005 @req PACK-006 @req DOC-001 imports and opens ${profile.id} offline`, async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const pdfBase64 = Buffer.from(await murphyFixture(profile)).toString("base64");
    await page.addInitScript(
      ({ pdf, hash }) => {
        const bytes = Uint8Array.from(atob(pdf), (char) => char.charCodeAt(0));
        const digest = crypto.subtle.digest.bind(crypto.subtle);
        crypto.subtle.digest = async (algorithm, input) => {
          const data =
            input instanceof ArrayBuffer
              ? new Uint8Array(input)
              : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
          return data.length === bytes.length &&
            data.every((value, index) => value === bytes[index])
            ? Uint8Array.from(hash.match(/../g)!, (pair) => parseInt(pair, 16)).buffer
            : digest(algorithm, input);
        };
        // Fake handle methods survive IndexedDB cloning.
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
          value: async () => new File([bytes], "book.pdf"),
        });
        Object.defineProperty(window, "showOpenFilePicker", {
          get: () =>
            sessionStorage.getItem("unsupported")
              ? undefined
              : async () => [{ kind: "file", name: "book.pdf" }],
        });
      },
      { pdf: pdfBase64, hash: hashes[profile.id].book },
    );
    const requests: { method: string; body: string | null; url: string }[] = [];
    context.on("request", (request) =>
      requests.push({ method: request.method(), body: request.postData(), url: request.url() }),
    );
    await addDemo(page);
    await completeInStore(page, ["demo-course/1.1"]);
    requests.length = 0;
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const before = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
    await page.getByRole("link", { name: "Библиотека" }).click();
    const title =
      profile.id === "essential-4"
        ? "Essential Grammar in Use (4-е издание)"
        : "English Grammar in Use (4-е издание)";
    await page.getByRole("button", { name: `Добавить ${title}`, exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toHaveValue(
      profile.id,
    );
    await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
    await page.getByRole("button", { name: "Сохранить выбор" }).click();
    await expect(page.getByText("Выбор сохранён")).toBeVisible();
    const add = page.getByRole("button", { name: "Прочитать и добавить" });
    await add.press("Enter");
    const success = page.getByRole("status").filter({ hasText: "Книга добавлена" });
    await expect(success.or(page.getByRole("alert"))).toBeVisible({ timeout: 60_000 });
    await expect(success).toBeVisible();
    await expect(page.getByText(`0 из ${count} упражнений сделано`)).toBeVisible();
    await expect(
      page
        .getByRole("combobox", { name: "Издание", exact: true })
        .locator(`option[value="${profile.id}"]`),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "Сегодня" }).click();
    await expect(page.getByRole("button", { name: "Добавить свою книгу" })).toHaveCount(0);
    await page.getByRole("link", { name: "Библиотека" }).click();
    await expect(
      page.getByText(profile.id === "essential-4" ? "Базовый уровень" : "Средний уровень"),
    ).toBeVisible();
    const after = await page.evaluate(async () => (await navigator.storage.estimate()).usage ?? 0);
    expect(after - before).toBeLessThan(5_000_000);

    await page.evaluate(() => sessionStorage.setItem("unsupported", "yes"));
    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByText(
        "Этот браузер не может сохранить доступ к файлам. Добавить свои книги можно в Chrome или Edge на компьютере.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Попробовать демо" })).toHaveCount(0);
    await page.getByRole("link", { name: "Сегодня" }).click();
    await expect(page.getByRole("region", { name: "Сегодня", exact: true })).toContainText(
      "сделано 1 из 3",
    );
    await page.getByRole("link", { name: "Библиотека" }).click();
    const ownCard = page
      .locator("li.book")
      .filter({ has: page.getByRole("heading", { name: title }) });
    await expect(ownCard).toContainText("Добавлена");
    await ownCard.getByRole("link", { name: /Раздел 1\./u }).click();
    const pages = page.locator(".pages li[data-page]");
    await expect(pages).toHaveCount(2);
    await expect(pages.first()).toHaveAttribute("data-page", "2");
    await expect(pages.nth(1)).toHaveAttribute("data-page", "3");
    const exercise = page.getByRole("article", { name: "Упражнение 1.1" });
    await exercise.getByRole("button", { name: "Упражнение 1.1" }).press("Enter");
    await expect(pages.nth(1).locator("canvas[data-drawn]")).toBeInViewport();
    await exercise.getByRole("textbox", { name: /^Пункт 2\./u }).fill("cat");
    await exercise.getByRole("textbox", { name: /^Пункт 3\./u }).fill("dog");
    await exercise.getByRole("button", { name: "Проверить" }).click();
    await expect(exercise).toContainText("верно 2 из 2");

    const origin = new URL(page.url()).origin;
    expect(
      requests.filter(
        ({ method, body, url }) =>
          url.startsWith("http") &&
          (method !== "GET" ||
            body !== null ||
            new URL(url).origin !== origin ||
            /\.pdf(?:$|\?)/u.test(url)),
      ),
    ).toEqual([]);
  });
}
