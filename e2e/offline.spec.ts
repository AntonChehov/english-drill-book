import { addDemo, databaseOf, failedLoad } from "./demo";
import { expect, test } from "./fixtures";
import {
  answers11,
  checkButton,
  completeInStore,
  exerciseOf,
  fill,
  pagesPanel,
  rowOf,
  todayCard,
  unitHeading,
  unitAddress,
} from "./study";

test.describe("PROD-003 Offline after the first load", () => {
  test.use({ serviceWorkers: "allow" });

  test("@req PROD-003 a reload (C-04) with no network opens Today with the stored books and progress, and a unit works", async ({
    page,
    context,
    allowConsoleError,
  }) => {
    allowConsoleError(failedLoad);
    await addDemo(page);
    await completeInStore(page, ["demo-course/1.1"]);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    await context.setOffline(true);
    await page.reload();

    // The books and the progress are read from the store, not from the demo being offered again.
    const today = todayCard(page);
    await expect(today).toContainText("сделано 1 из 3");
    await expect(
      page.getByRole("heading", { level: 2, name: "Демо-книги добавлены" }),
    ).toBeVisible();

    await today.getByRole("link", { name: "Открыть раздел" }).click();
    await expect(unitHeading(page)).toHaveText(/Раздел 1\.\s/);
    await expect(pagesPanel(page).getByRole("alert")).toContainText(
      "Страницы демо-книги показываются только при подключении к интернету.",
    );

    // An answer is checked and kept: it is still there after another reload with no network.
    await fill(exerciseOf(page, "1.1"), answers11);
    await checkButton(exerciseOf(page, "1.1")).click();
    await expect(rowOf(exerciseOf(page, "1.1"), "1")).toContainText("✓ Верно");
    await page.reload();
    await expect(unitHeading(page)).toHaveText(/Раздел 1\.\s/);
    await expect(exerciseOf(page, "1.1")).toContainText("Сделано");
  });

  test("@req PLAY-006 @req PLAY-012 checks a text by keyboard and restores its diff and edited draft offline", async ({
    page,
    context,
    allowConsoleError,
  }) => {
    allowConsoleError(failedLoad);
    await addDemo(page);
    await page.goto(unitAddress("2"));
    await expect(unitHeading(page)).toHaveText(/Раздел 2\.\s/);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    const exercise = exerciseOf(page, "2.3");
    const field = exercise.getByRole("textbox", { name: "Ваш текст" });
    await field.focus();
    await page.keyboard.insertText("Omar runs");
    await checkButton(exercise).focus();
    await page.keyboard.press("Enter");
    await expect(exercise).toContainText("Неверно");
    await expect(exercise).toContainText("Лишнее: runs");
    await context.setOffline(true);
    await page.reload();
    await expect(field).toHaveValue("Omar runs");
    await expect(exercise).toContainText("Лишнее: runs");

    await field.focus();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText("Omar lives");
    await expect(exercise).not.toContainText("Неверно");
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText("Omar runs");
    await expect(exercise).not.toContainText("Неверно");
    await field.blur();
    await expect
      .poll(async () =>
        (await databaseOf(page)).stores["drafts"]?.some(
          (draft) =>
            typeof draft === "object" &&
            draft !== null &&
            "answers" in draft &&
            typeof draft.answers === "object" &&
            draft.answers !== null &&
            "text" in draft.answers &&
            draft.answers.text === "Omar runs",
        ),
      )
      .toBe(true);
    await page.reload();
    await expect(field).toHaveValue("Omar runs");
    await expect(exercise).not.toContainText("Неверно");
    await checkButton(exercise).focus();
    await page.keyboard.press("Enter");
    await expect(exercise).toContainText("Неверно");
    await expect(exercise).toContainText("Лишнее: runs");
    await field.focus();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText("Omar lives");
    await checkButton(exercise).focus();
    await page.keyboard.press("Enter");
    await expect(exercise).toContainText("Неверно");
    await expect(exercise).not.toContainText("Лишнее: runs");
    await expect(exercise).toContainText("Пропущено:");
  });
});
