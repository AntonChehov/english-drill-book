import { readFile } from "node:fs/promises";
import { seedCoach } from "./coach-fixture";
import { expect, test } from "./fixtures";
import { addressOf } from "./views";

test.use({ serviceWorkers: "allow" });

test("@req DATA-007 @req DATA-008 @req DATA-009 @req DATA-013 @req PROG-006 offline transfer preserves Coach and checklist across profiles", async ({
  page,
  context,
  openCleanPage,
}) => {
  await page.clock.setFixedTime(new Date("2026-05-15T12:00:00Z"));
  await seedCoach(page);
  const coach = page.getByRole("region", { name: "Сегодня: учебный план" });
  const progress = page.getByRole("region", { name: "Прогресс по учебникам" });
  await progress.getByRole("button", { name: /Pack english-4/ }).click();
  await progress.getByRole("button", { name: /Pack essential-4/ }).click();
  await coach.getByRole("link", { name: "другая тема" }).click();
  await page.getByRole("button", { name: /Synthetic seven/ }).click();
  await expect(coach.getByRole("heading", { name: "Synthetic seven" })).toBeVisible();
  const tick = page.getByRole("region", { name: "Другие дела дня" }).getByRole("checkbox").first();
  await tick.click();
  await expect(tick).toBeChecked();
  await page.goto(addressOf("/study/essential-4/7"));
  await page.getByRole("textbox", { name: /^Пункт 1\./ }).fill("blue");
  await page.getByRole("button", { name: "Проверить" }).click();
  await expect(page.getByRole("article")).toContainText("Сделано");
  await page.goto(addressOf("/"));
  await progress.getByRole("button", { name: /Pack english-4/ }).click();
  await coach.getByRole("link", { name: "другая тема" }).click();
  await page.getByRole("button", { name: /Synthetic two/ }).click();
  await expect(coach.getByRole("heading", { name: "Synthetic two" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Сегодня: учебный план" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Другие дела дня" }).getByRole("checkbox").first(),
  ).toBeChecked();
  const goal = page.getByRole("region", { name: "Цель по учебникам Мёрфи" });
  await expect(goal.getByRole("listitem").first()).toContainText("2%");
  const today = await page.locator("main").innerText();
  await page.goto(addressOf("/topics"));
  await expect(page.getByRole("button", { name: /Synthetic two/ })).toBeVisible();
  const topics = await page.locator("main").innerText();
  await page.goto(addressOf("/about"));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const target = await openCleanPage(addressOf("/"));
  await target.clock.setFixedTime(new Date("2026-05-15T12:00:00Z"));
  await seedCoach(target);
  await target.goto(addressOf("/about"));
  await target.evaluate(() => navigator.serviceWorker.ready);
  await target.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await target.context().setOffline(true);
  await page.getByRole("button", { name: "Экспорт данных" }).focus();
  await page.keyboard.press("Enter");
  const downloadLink = page.getByRole("link", { name: "Скачать файл" });
  const downloadPromise = page.waitForEvent("download");
  await downloadLink.click();
  const download = await downloadPromise;
  const bytes = await readFile((await download.path())!);
  const data = JSON.parse(bytes.toString());
  expect(data.attempts.length).toBeGreaterThan(0);
  expect(data).not.toHaveProperty("packs");
  expect(data).not.toHaveProperty("drafts");
  expect(JSON.stringify(data)).not.toContain("Choose a colour");
  await target.getByRole("checkbox", { name: "Импортировать настройки" }).check();
  const chooserPromise = target.waitForEvent("filechooser");
  await target.getByRole("button", { name: "Выбрать файл" }).focus();
  await target.keyboard.press("Enter");
  await (
    await chooserPromise
  ).setFiles({
    name: "progress.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(
    target.getByRole("status").filter({ hasText: "Данные импортированы" }),
  ).toBeVisible();
  const repeatChooser = target.waitForEvent("filechooser");
  await target.getByRole("button", { name: "Выбрать файл" }).click();
  await (
    await repeatChooser
  ).setFiles({
    name: "progress.json",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(target.getByRole("status").filter({ hasText: "Новых данных нет" })).toBeVisible();
  await target.goto(addressOf("/"));
  await expect(target.locator("main")).toHaveText(today, { useInnerText: true });
  await expect(
    target.getByRole("region", { name: "Другие дела дня" }).getByRole("checkbox").first(),
  ).toBeChecked();
  await target.goto(addressOf("/topics"));
  await expect(target.locator("main")).toHaveText(topics, { useInnerText: true });
  await target.reload();
  await expect(target.locator("main")).toHaveText(topics, { useInnerText: true });
});

test("@req DATA-007 @req DATA-008 @req DATA-013 invalid files and cancelled sharing leave a downloadable export", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true });
    Object.defineProperty(navigator, "share", {
      value: async () => {
        throw new DOMException("cancelled", "AbortError");
      },
    });
  });
  await page.goto(addressOf("/about"));
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Выбрать файл" }).click();
  await (
    await chooserPromise
  ).setFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Не удалось импортировать" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "На главную" }).click();
  await page.getByRole("link", { name: "О приложении" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Это не файл экспорта прогресса" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Экспорт данных" }).click();
  await page.getByRole("button", { name: "Поделиться файлом" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Не удалось отправить" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Скачать файл" })).toBeVisible();
});

test("@req DATA-013 download is offered without file sharing", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: undefined });
  });
  await page.goto(addressOf("/about"));
  await page.getByRole("button", { name: "Экспорт данных" }).click();
  await expect(page.getByRole("link", { name: "Скачать файл" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Поделиться файлом" })).toHaveCount(0);
  await expect(page.getByText("Файл можно отправить любым удобным способом.")).toBeVisible();
});
