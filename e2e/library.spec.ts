import { AxeBuilder } from "@axe-core/playwright";
import { databaseName, databaseOf, demoPdf } from "./demo";
import { expect, test, unitAddress } from "./study";
import { addressOf } from "./views";

test("@req PACK-007 keyboard removal, reload and an open unit in another tab @demo", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto(unitAddress("1"));
  await expect(other.getByRole("heading", { level: 1 })).toContainText("Раздел 1.");
  await page.goto(addressOf("/"));
  const remove = page.getByRole("button", { name: "Убрать демо" });
  await remove.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Отмена" })).toBeFocused();
  await page.getByRole("link", { name: "Темы", exact: true }).focus();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Да, убрать" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Попробовать демо" })).toBeVisible();
  await other.bringToFront();
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("Раздел не найден");
  await page.reload();
  await expect(page.getByRole("button", { name: "Попробовать демо" })).toBeVisible();
  expect((await databaseOf(page)).stores["packs"]).toEqual([]);
});

test("@req PACK-007 an old unit cannot save a draft after removal and reinstallation @demo", async ({
  page,
  context,
}) => {
  const old = await context.newPage();
  await old.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  await old.goto(unitAddress("1"));
  await expect(old.getByRole("heading", { level: 1 })).toContainText("Раздел 1.");
  await page.goto(addressOf("/"));
  await page.getByRole("button", { name: "Убрать демо" }).click();
  await page.getByRole("button", { name: "Да, убрать" }).click();
  await page.getByRole("button", { name: "Попробовать демо" }).click();
  await expect(page.getByRole("heading", { name: "Демо-книги добавлены" })).toBeVisible();
  await old.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const original = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (storeNames, mode, options) {
        const transaction = original.call(this, storeNames, mode, options);
        const names = typeof storeNames === "string" ? [storeNames] : [...storeNames];
        if (mode === "readwrite" && names.includes("drafts")) {
          transaction.addEventListener("complete", () => resolve(), { once: true });
          transaction.addEventListener("abort", () => reject(transaction.error), { once: true });
        }
        return transaction;
      };
      const input = document.querySelector<HTMLInputElement>("article input");
      if (!input) throw new Error("Exercise input is missing");
      input.value = "late answer";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
  expect((await databaseOf(page)).stores["drafts"]).toEqual([]);
});

test("@req PROD-011 an own unit opens while demo repair waits for its file @demo", async ({
  page,
}) => {
  await page.goto(addressOf("/"));
  await page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name);
      open.addEventListener("success", () => resolve(open.result));
      open.addEventListener("error", () => reject(open.error));
    });
    const tx = db.transaction("packs", "readwrite");
    const packs = tx.objectStore("packs");
    const request = packs.get("demo-course");
    request.addEventListener("success", () =>
      packs.put({ ...request.result, id: "own-book", title: "My practice" }),
    );
    packs.delete("demo-drills");
    await new Promise<void>((resolve, reject) => {
      tx.addEventListener("complete", () => resolve());
      tx.addEventListener("error", () => reject(tx.error));
    });
    db.close();
  }, databaseName);
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(demoPdf, async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "My practice" })).toBeVisible();
    const own = page.locator("li.book").filter({ hasText: "My practice" });
    await own.getByRole("link", { name: /Раздел 1/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Раздел 1.");
  } finally {
    release?.();
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`@req PACK-007 confirmation is accessible in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(addressOf("/"));
    await page.getByRole("button", { name: "Убрать демо" }).click();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.filter(({ impact }) => impact === "serious" || impact === "critical"),
    ).toEqual([]);
  });
}
