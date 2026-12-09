import { seedCoach } from "./coach-fixture";
import { expect, failNextPut, refusePuts, test } from "./study";

test.use({ serviceWorkers: "allow" });

test("@req PROG-005 @req PROG-006 @req PROG-008 @req PROG-009 @req PROG-013 @req PROG-017 focus, rejected write, exact drill and offline checklist", async ({
  page,
  context,
}) => {
  await refusePuts(page);
  await seedCoach(page);
  const coach = page.getByRole("region", { name: "Учебный план" });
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
  await coach.getByLabel("Книга").selectOption("english-4");
  await expect(coach.getByRole("heading", { name: "Synthetic one" })).toBeVisible();
  await coach.getByLabel("Книга").selectOption("essential-4");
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
