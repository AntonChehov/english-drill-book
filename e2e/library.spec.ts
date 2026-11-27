import { AxeBuilder } from "@axe-core/playwright";
import { databaseOf } from "./demo";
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
