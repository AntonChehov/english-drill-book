import { createHash } from "node:crypto";
import { englishProfile, essentialProfile } from "../src/domain/books/murphy/profiles";
import { expect, test } from "./fixtures";
import { murphyFixture } from "./murphy-fixture";

test.use({ serviceWorkers: "allow" });

for (const profile of [essentialProfile, englishProfile]) {
  test(`@req BOOK-004 @req PACK-005 @req PACK-006 @req DOC-001 @req DATA-001 recognises shifted ${profile.id} locally`, async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    const pdf = Buffer.from(
      await murphyFixture(profile, {
        beforeUnits: 1,
        afterUnit: 1,
        betweenUnits: 2,
        beforeKeys: 3,
        vectorFirstBlank: true,
        splitFirstMarkers: true,
      }),
    );
    const sha256 = createHash("sha256").update(pdf).digest("hex");
    const totalPages = (profile.id === "essential-4" ? 294 : 364) + 6;
    await page.addInitScript((base64) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      // The handle's test-only method survives IndexedDB cloning.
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
        value: async () => new File([bytes], "shifted.pdf"),
      });
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [{ kind: "file", name: "shifted.pdf" }],
      });
    }, pdf.toString("base64"));
    const requests: { method: string; body: string | null; url: string }[] = [];
    context.on("request", (request) =>
      requests.push({ method: request.method(), body: request.postData(), url: request.url() }),
    );
    await page.goto("/#/library");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.getByRole("button", { name: `Добавить ${profile.title}`, exact: true }).click();
    await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
    await page.getByRole("button", { name: "Сохранить выбор" }).click();
    await expect(page.getByText("Выбор сохранён")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Прочитать и добавить" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Книга добавлена" })).toBeVisible({
      timeout: 60_000,
    });
    const source = await page.evaluate(async (id) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("english-drill-book");
        request.addEventListener("success", () => resolve(request.result));
        request.addEventListener("error", () => reject(request.error));
      });
      const pack = await new Promise<{ source: { documents: unknown[] } }>((resolve, reject) => {
        const request = db.transaction("packs").objectStore("packs").get(id);
        request.addEventListener("success", () => resolve(request.result));
        request.addEventListener("error", () => reject(request.error));
      });
      db.close();
      return pack.source.documents;
    }, profile.id);
    expect(source).toEqual([{ role: "book", sha256, pages: totalPages }]);
    await page.getByRole("link", { name: "Библиотека" }).click();
    const card = page
      .locator("li.book")
      .filter({ has: page.getByRole("heading", { name: profile.title }) });
    await card.getByRole("link", { name: /Раздел 1\./u }).click();
    const pages = page.locator(".pages li[data-page]");
    await expect(pages).toHaveCount(2);
    await expect(pages.first()).toHaveAttribute("data-page", "3");
    await expect(pages.nth(1)).toHaveAttribute("data-page", "4");
    for (const [id, answers] of [
      [
        "1.1",
        [
          [2, "cat"],
          [3, "dog"],
        ],
      ],
      [
        "1.2",
        [
          [profile.id === "essential-4" ? 2 : 1, "owl"],
          [profile.id === "essential-4" ? 3 : 2, "hen"],
        ],
      ],
    ] as const) {
      const exercise = page.getByRole("article", { name: `Упражнение ${id}` });
      await exercise.getByRole("button", { name: `Упражнение ${id}`, exact: true }).click();
      for (const [item, answer] of answers)
        await exercise
          .getByRole("textbox", { name: new RegExp(`^Пункт ${item}\\.`, "u") })
          .fill(answer);
      await exercise.getByRole("button", { name: "Проверить" }).click();
      await expect(exercise).toContainText("верно 2 из 2");
    }
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("article", { name: "Упражнение 1.1" })).toContainText(
      "верно 2 из 2",
    );
    await expect(page.getByRole("article", { name: "Упражнение 1.2" })).toContainText(
      "верно 2 из 2",
    );
    await expect(pages.first()).toHaveAttribute("data-page", "3");
    await expect(pages.nth(1)).toHaveAttribute("data-page", "4");
    await page.goto(`/#/study/${profile.id}/2`);
    await expect(pages.first()).toHaveAttribute("data-page", "7");
    await expect(pages.nth(1)).toHaveAttribute("data-page", "8");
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

test("@req BOOK-004 @req PACK-005 @req PACK-006 rejects another profile and changed bytes without replacing the saved choice", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const original = Buffer.from(await murphyFixture(essentialProfile, { beforeUnits: 1 })).toString(
    "base64",
  );
  const wrong = Buffer.from(await murphyFixture(englishProfile, { beforeUnits: 1 })).toString(
    "base64",
  );
  await page.addInitScript(
    (files) => {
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
          const key =
            sessionStorage.getItem("replace") === "yes" || this.name === "wrong.pdf"
              ? "wrong"
              : "original";
          const bytes = Uint8Array.from(atob(files[key]), (char) => char.charCodeAt(0));
          return new File([bytes], this.name);
        },
      });
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [
          {
            kind: "file",
            name: sessionStorage.getItem("pickWrong") === "yes" ? "wrong.pdf" : "original.pdf",
          },
        ],
      });
    },
    { original, wrong },
  );
  await page.goto("/#/library");
  await page
    .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
    .click();
  const choose = page.getByRole("button", { name: "Выбрать PDF книги" });
  const save = page.getByRole("button", { name: "Сохранить выбор" });
  await choose.click();
  await save.click();
  await expect(page.getByText("Выбор сохранён")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => sessionStorage.setItem("pickWrong", "yes"));
  await choose.click();
  await save.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Файл не соответствует выбранному изданию", {
    timeout: 60_000,
  });
  await page.reload();
  await page
    .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
    .click();
  await expect(page.getByText("original.pdf")).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem("replace", "yes"));
  await page.getByRole("button", { name: "Прочитать и добавить" }).click();
  await expect(page.getByRole("alert")).toContainText("Не удалось прочитать книгу", {
    timeout: 60_000,
  });
  await page.reload();
  await page
    .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
    .click();
  await expect(page.getByText("original.pdf")).toBeVisible();
  await expect(page.getByText("Не добавлена").first()).toBeVisible();
});
