import { essentialProfile } from "../src/domain/books/murphy/profiles";
import { expect, test } from "./fixtures";
import { murphyFixture } from "./murphy-fixture";

for (const [kind, message] of [
  ["unnumbered", "ключ"],
  ["missing first answer", "ключ"],
  ["unanswered first item", "ключ"],
  ["missing numbered prompts", "ключ"],
  ["ambiguous", "неоднозначное расположение"],
] as const) {
  test(`@req BOOK-004 @req PACK-006 rejects ${kind} without replacing a saved choice`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const good = Buffer.from(
      await murphyFixture(essentialProfile, {
        beforeUnits: 1,
        vectorFirstBlank: kind === "missing first answer",
      }),
    ).toString("base64");
    const bad = Buffer.from(
      await murphyFixture(essentialProfile, {
        beforeUnits: 1,
        unnumberedFirstKey: kind === "unnumbered",
        missingFirstAnswer: kind === "missing first answer",
        duplicateUnit2: kind === "ambiguous",
        vectorFirstBlank: kind === "missing first answer",
        unansweredFirstItem: kind === "unanswered first item",
        missingFirstPrompts: kind === "missing numbered prompts",
      }),
    ).toString("base64");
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
            const bytes = Uint8Array.from(
              atob(this.name === "good.pdf" ? files.good : files.bad),
              (char) => char.charCodeAt(0),
            );
            return new File([bytes], this.name);
          },
        });
        Object.defineProperty(window, "showOpenFilePicker", {
          value: async () => [
            { kind: "file", name: sessionStorage.getItem("bad") ? "bad.pdf" : "good.pdf" },
          ],
        });
      },
      { good, bad },
    );
    await page.goto("/#/library");
    const open = page.getByRole("button", {
      name: `Добавить ${essentialProfile.title}`,
      exact: true,
    });
    await open.click();
    const choose = page.getByRole("button", { name: "Выбрать PDF книги" });
    const save = page.getByRole("button", { name: "Сохранить выбор" });
    await choose.click();
    await save.click();
    await expect(page.getByText("Выбор сохранён")).toBeVisible({ timeout: 60_000 });
    await page.evaluate(() => sessionStorage.setItem("bad", "yes"));
    await choose.click();
    await save.click();
    await expect(page.getByRole("alert")).toContainText(message, { timeout: 60_000 });
    await page.reload();
    await open.click();
    await expect(page.getByText("good.pdf")).toBeVisible();
  });
}

for (const action of ["replace", "remove"] as const) {
  test(`@req PACK-005 @req PACK-006 rejects an import when another tab ${action}s its selection`, async ({
    page,
    context,
  }) => {
    test.setTimeout(180_000);
    const first = Buffer.from(await murphyFixture(essentialProfile, { beforeUnits: 1 })).toString(
      "base64",
    );
    const second = Buffer.from(
      await murphyFixture(essentialProfile, {
        beforeUnits: 3,
        betweenUnits: 2,
        beforeKeys: 1,
      }),
    ).toString("base64");
    await context.addInitScript(
      (files) => {
        type Gate = { hold?: boolean; started?: boolean; release?: () => void };
        const gate = window as unknown as Gate;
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
            const bytes = Uint8Array.from(
              atob(this.name === "first.pdf" ? files.first : files.second),
              (char) => char.charCodeAt(0),
            );
            const file = new File([bytes], this.name);
            if (gate.hold) {
              gate.hold = false;
              gate.started = true;
              await new Promise<void>((resolve) => {
                gate.release = resolve;
              });
            }
            return file;
          },
        });
        Object.defineProperty(window, "showOpenFilePicker", {
          value: async () => [
            { kind: "file", name: sessionStorage.getItem("second") ? "second.pdf" : "first.pdf" },
          ],
        });
      },
      { first, second },
    );
    await page.goto("/#/library");
    await page
      .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Выбрать PDF книги" }).click();
    await page.getByRole("button", { name: "Сохранить выбор" }).click();
    await expect(page.getByText("Выбор сохранён")).toBeVisible({ timeout: 60_000 });
    const other = await context.newPage();
    await other.goto("/#/library");
    await other
      .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
      .click();
    await expect(other.getByText("first.pdf")).toBeVisible();
    await page.evaluate(() => {
      Object.assign(window, { hold: true });
    });
    await page.getByRole("button", { name: "Прочитать и добавить" }).click();
    await page.waitForFunction(() => (window as unknown as { started?: boolean }).started);
    if (action === "replace") {
      await other.evaluate(() => sessionStorage.setItem("second", "yes"));
      await other.getByRole("button", { name: "Выбрать PDF книги" }).click();
      await other.getByRole("button", { name: "Сохранить выбор" }).click();
      await expect(other.getByText("Выбор сохранён")).toBeVisible({ timeout: 60_000 });
    } else {
      await other.getByRole("button", { name: "Удалить выбор" }).click();
      await expect(other.getByText("Выбор удалён")).toBeVisible();
    }
    await page.evaluate(() => (window as unknown as { release: () => void }).release());
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("status").filter({ hasText: "Книга добавлена" })).toHaveCount(0);
    await other.reload();
    await other
      .getByRole("button", { name: `Добавить ${essentialProfile.title}`, exact: true })
      .click();
    if (action === "replace") {
      await expect(other.getByText("second.pdf")).toBeVisible();
      await other.getByRole("button", { name: "Прочитать и добавить" }).click();
      await expect(other.getByRole("status").filter({ hasText: "Книга добавлена" })).toBeVisible({
        timeout: 60_000,
      });
      await other.goto(`/#/study/${essentialProfile.id}/1`);
      await expect(other.locator(".pages li[data-page]").first()).toHaveAttribute("data-page", "5");
      await expect(other.locator(".pages li[data-page]").nth(1)).toHaveAttribute("data-page", "6");
    } else {
      await expect(other.getByText("first.pdf")).toHaveCount(0);
      await expect(other.getByText("Не добавлена").first()).toBeVisible();
    }
  });
}
