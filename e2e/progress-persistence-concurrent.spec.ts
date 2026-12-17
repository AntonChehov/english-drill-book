import { checkButton, exerciseOf, expect, fieldOf, openUnit, test } from "./study";

test("@req DATA-011 @req DATA-014 simultaneous first checks request persistence once", async ({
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
          await new Promise<void>((resolve) => {
            window.addEventListener("release-persistence", () => resolve(), { once: true });
          });
          return false;
        },
      },
    });
  });
  const other = await context.newPage();
  await openUnit(page, "1");
  await openUnit(other, "1");
  const first = exerciseOf(page, "1.1");
  const second = exerciseOf(other, "1.1");
  await fieldOf(first, "1").fill("first original answer");
  await fieldOf(second, "1").fill("second original answer");
  await checkButton(first).click();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("persistence-requests")))
    .toBe("1");
  await checkButton(second).click();
  await expect(second).toContainText("Неверно");
  await page.evaluate(() => window.dispatchEvent(new Event("release-persistence")));
  await expect(
    page.getByRole("status").filter({ hasText: "Регулярно экспортируйте данные" }),
  ).toBeVisible();
  await other.evaluate(() => navigator.locks.request("english-drill-book-persistence", () => {}));
  expect(await page.evaluate(() => localStorage.getItem("persistence-requests"))).toBe("1");
});
