import {
  checkButton,
  exerciseOf,
  expect,
  failNextAttempts,
  fieldOf,
  openUnit,
  refuseAttempts,
  test,
} from "./study";
import { addressOf } from "./views";

test("@req DATA-011 @req DATA-014 failed check, retry, reload and a second tab request only once", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "storage", {
      configurable: true,
      value: {
        persisted: async () => false,
        persist: async () => {
          localStorage.setItem(
            "persistence-requests",
            String(Number(localStorage.getItem("persistence-requests") || 0) + 1),
          );
          return false;
        },
      },
    });
  });
  await refuseAttempts(page);
  await openUnit(page, "1");
  await fieldOf(exerciseOf(page, "1.1"), "1").fill("an original answer");
  await failNextAttempts(page);
  await checkButton(exerciseOf(page, "1.1")).click();
  await expect(exerciseOf(page, "1.1")).toContainText("не удалось");
  expect(await page.evaluate(() => localStorage.getItem("persistence-requests"))).toBeNull();
  await exerciseOf(page, "1.1").getByRole("button", { name: "Повторить" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Регулярно экспортируйте данные" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Регулярно экспортируйте данные")).toHaveCount(0);
  const other = await context.newPage();
  await other.goto(addressOf("/study/demo-course/1"));
  const exercise = exerciseOf(other, "1.1");
  await fieldOf(exercise, "1").fill("another answer");
  await checkButton(exercise).click();
  await expect(exercise).toContainText("Неверно");
  await other.evaluate(() => navigator.locks.request("english-drill-book-persistence", () => {}));
  expect(await page.evaluate(() => localStorage.getItem("persistence-requests"))).toBe("1");
  await other.goto(addressOf("/about"));
  await expect(other.getByText(/Регулярно экспортируйте данные/)).toBeVisible();
});
