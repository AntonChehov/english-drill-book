import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { seedCoach } from "./coach-fixture";
import { demoStates } from "./demo";
import { expect, test } from "./fixtures";
import { addressOf, plainViews as views, themes } from "./views";

/** WCAG 2.1 AA; serious and critical violations fail (constitution C-07). */
const failingImpacts = new Set(["serious", "critical"]);

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return results.violations
    .filter((violation) => failingImpacts.has(violation.impact ?? ""))
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target.join(" ")),
    }));
}

for (const view of views) {
  for (const theme of themes) {
    test(`${view.name} in the ${theme} theme has no serious accessibility violations`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(addressOf(view.path));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(view.heading);

      expect(await seriousViolations(page)).toEqual([]);
    });
  }
}

// The start screen with the demo added, kept, failed and not kept, and the message about newer
// data.
for (const state of demoStates) {
  for (const theme of themes) {
    test(`${state.name} in the ${theme} theme has no serious accessibility violations`, async ({
      page,
      allowConsoleError,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await state.reach(page, allowConsoleError);

      expect(await seriousViolations(page)).toEqual([]);
    });
  }
}
for (const theme of themes) {
  for (const path of ["/", "/topics"]) {
    test(`@req PROG-006 @req PROG-008 Coach ${path} in ${theme} has no serious accessibility violations`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      await seedCoach(page);
      if (path === "/topics") {
        await page.goto(addressOf(path));
        await expect(page.getByRole("heading", { name: "Pack essential-4" })).toBeVisible();
      }
      expect(await seriousViolations(page)).toEqual([]);
    });
  }
}

// The theme chosen on «О приложении» over the system's, and the group of choices itself (PROD-005).
for (const [system, chosen] of [
  ["dark", "Светлая"],
  ["light", "Тёмная"],
] as const) {
  test(`about with «${chosen}» chosen over a ${system} system has no serious accessibility violations`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: system });
    await page.goto(addressOf("/about"));
    await page.getByRole("radio", { name: chosen }).check();

    expect(await seriousViolations(page)).toEqual([]);
  });
}

for (const theme of themes) {
  test(`@req BOOK-001 @req BOOK-014 catalogue keyboard form and errors are accessible in ${theme}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "showOpenFilePicker", { value: async () => [] });
    });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(addressOf("/library"));
    const card = page.getByRole("region", {
      name: "Грамматика. Сборник упражнений (9-е издание)",
    });
    const add = card.getByRole("button", {
      name: "Добавить Грамматика. Сборник упражнений (9-е издание)",
    });
    await expect(card).toContainText("Ю. Б. Голицынский");
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "Издание", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Сохранить выбор" }).press("Enter");
    await expect(page.getByRole("alert")).toHaveCount(2);
    expect(await seriousViolations(page)).toEqual([]);
    await page.getByRole("button", { name: "Закрыть" }).press("Enter");
    await expect(add).toBeFocused();
  });
}

test("@req PROD-007 the own-book form has no serious accessibility violations", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", { value: async () => [] });
  });
  await page.goto(addressOf("/"));
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  await page.getByRole("combobox", { name: "Издание", exact: true }).selectOption("golitsynsky-9");
  await page.getByRole("button", { name: "Сохранить выбор" }).click();
  expect(await seriousViolations(page)).toEqual([]);
});
