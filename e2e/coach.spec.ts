import { seedCoach } from "./coach-fixture";
import { expect, failNextPut, refusePuts, test } from "./study";
import { addressOf } from "./views";

test.use({ serviceWorkers: "allow" });

test("@req PROG-006 @req PROG-013 shared Murphy goal survives switching and offline reload", async ({
  page,
  context,
}) => {
  await seedCoach(page);
  const goal = page.getByRole("region", { name: "Цель по учебникам Мёрфи" });
  const a1 = goal.getByRole("listitem").first();
  await expect(a1).toContainText("0%");
  const study = await context.newPage();
  await study.goto(addressOf("/study/essential-4/7"));
  await study.getByRole("button", { name: "Выполнить упражнение" }).click();
  await expect(study.getByRole("article")).toContainText("Сделано");
  await expect(a1).toContainText("2%");
  const books = page.getByRole("region", { name: "Прогресс по учебникам" });
  await books.getByRole("button", { name: /Pack english-4/ }).click();
  await expect(page.getByRole("heading", { name: "Synthetic one" })).toBeVisible();
  await expect(a1).toContainText("2%");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Synthetic one" })).toBeVisible();
  await expect(a1).toContainText("2%");
});

test("@req PROG-005 @req PROG-006 @req PROG-008 @req PROG-009 @req PROG-013 @req PROG-017 focus, rejected write, exact drill and offline checklist", async ({
  page,
  context,
}) => {
  await refusePuts(page);
  await seedCoach(page);
  const coach = page.getByRole("region", { name: "Сегодня: учебный план" });
  const progress = page.getByRole("region", { name: "Прогресс по учебникам" });
  await expect(coach.getByText("Тема может не совпадать с упражнениями")).toBeVisible();
  await coach.getByRole("link", { name: "другая тема" }).focus();
  await page.keyboard.press("Enter");
  const topic = page.getByRole("button", { name: /Synthetic seven/ });
  await failNextPut(page, "settings");
  await topic.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Выбор темы не удалось сохранить" }),
  ).toBeVisible();
  await topic.focus();
  await page.keyboard.press("Enter");
  await expect(coach.getByRole("heading", { name: "Synthetic seven" })).toBeVisible();
  await progress.getByRole("button", { name: /Pack english-4/ }).click();
  await expect(coach.getByRole("heading", { name: "Synthetic one" })).toBeVisible();
  const essential = progress.getByRole("button", { name: /Pack essential-4/ });
  await essential.focus();
  await page.keyboard.press("Enter");
  await expect(coach.getByRole("heading", { name: "Synthetic seven" })).toBeVisible();
  await page.reload();
  await expect(coach.getByRole("heading", { name: "Synthetic seven" })).toBeVisible();
  const drill = coach.getByRole("link", { name: /Упр\. 177/ });
  await drill.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/study\/golitsynsky-9\/7\?ex=177/u);
  await expect(page.locator("#ex-177")).toBeVisible();
  await page.getByRole("link", { name: "Сегодня", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Другие дела дня" })).toHaveCount(1);
  const tick = page.getByRole("region", { name: "Другие дела дня" }).getByRole("checkbox").first();
  await tick.click();
  await expect(tick).toBeChecked();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(tick).toBeChecked();
});

test("@req PROG-018 Coach highlights each step under the pointer without a tooltip", async ({
  page,
}) => {
  await seedCoach(page);
  const coach = page.getByRole("region", { name: "Сегодня: учебный план" });
  const steps = coach.locator(".step");
  await expect(steps).toHaveCount(2);
  for (const index of [0, 1]) {
    const hovered = steps.nth(index);
    const other = steps.nth(1 - index);
    await hovered.hover();
    await expect
      .poll(() => hovered.evaluate((element) => getComputedStyle(element).backgroundColor))
      .not.toBe(await other.evaluate((element) => getComputedStyle(element).backgroundColor));
  }
  const goal = page.getByRole("region", { name: "Цель по учебникам Мёрфи" });
  const rungs = goal.getByRole("listitem");
  await rungs.first().hover();
  await expect
    .poll(() => rungs.first().evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe(await rungs.nth(1).evaluate((element) => getComputedStyle(element).backgroundColor));
  await expect(goal.locator("[title]")).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(coach.locator("[title]")).toHaveCount(0);
});

test("@req PROG-006 @req PROG-009 @req PROG-013 responsive Coach layout and keyboard order", async ({
  page,
}) => {
  await seedCoach(page);
  const coach = page.getByRole("region", { name: "Сегодня: учебный план" });
  const checklist = page.getByRole("region", { name: "Другие дела дня" });
  const progress = page.getByRole("region", { name: "Прогресс по учебникам" });
  await expect(checklist.getByRole("checkbox")).toHaveCount(5);
  const goal = page.getByRole("region", { name: "Цель по учебникам Мёрфи" });
  const goalBox = (await goal.boundingBox())!;
  const todayBox = (await coach.boundingBox())!;
  const checklistBox = (await checklist.boundingBox())!;
  expect(goalBox.x).toBeCloseTo(todayBox.x, 0);
  expect(goalBox.x + goalBox.width).toBeCloseTo(checklistBox.x + checklistBox.width, 0);
  expect(goalBox.y + goalBox.height).toBeLessThanOrEqual(Math.min(todayBox.y, checklistBox.y));
  expect(checklistBox.x).toBeGreaterThan(todayBox.x + todayBox.width - 1);
  await coach.getByRole("link", { name: "другая тема" }).focus();
  await page.keyboard.press("Tab");
  await expect(coach.getByRole("link", { name: "Открыть юнит" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(coach.getByRole("link", { name: /Упражнение 6.1, не сделано/ })).toBeFocused();
  await page.setViewportSize({ width: 390, height: 800 });
  const narrowToday = (await coach.boundingBox())!;
  const narrowGoal = (await goal.boundingBox())!;
  expect(narrowGoal.x).toBeCloseTo(narrowToday.x, 0);
  expect(narrowGoal.width).toBeCloseTo(narrowToday.width, 0);
  expect(narrowGoal.y + narrowGoal.height).toBeLessThanOrEqual(narrowToday.y);
  const narrowChecklist = (await checklist.boundingBox())!;
  const narrowProgress = (await progress.boundingBox())!;
  expect(narrowChecklist.y).toBeGreaterThan(narrowToday.y + narrowToday.height - 1);
  expect(narrowProgress.y).toBeGreaterThan(narrowChecklist.y + narrowChecklist.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
