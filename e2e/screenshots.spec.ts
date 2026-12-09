import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { seedCoach } from "./coach-fixture";
import { demoStates } from "./demo";
import { expect, test } from "./fixtures";
import { addressOf, plainViews as views, themes } from "./views";

/**
 * One PNG per view, theme and width, made from the production build, and one per state of the start
 * screen's demo section after the first (`start-demo-added`, `start-demo-failed`,
 * `start-demo-kept`, `start-demo-not-kept`) and of the message about data of a newer version
 * (`newer-version`), from `demoStates` in e2e/demo.ts. File names are
 * `<view or state>-<theme>-<width>.png`; scripts/screenshots.mjs relies on them.
 */
const directory = process.env["SCREENSHOTS_DIR"] ?? "screenshots";
const widths = [1280, 390] as const;

test.beforeAll(() => mkdirSync(directory, { recursive: true }));

async function capture(page: Page, name: string) {
  // The pointer is left where the last click was; off the page, it highlights nothing (PROG-018).
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: join(directory, `${name}.png`),
    fullPage: true,
    animations: "disabled",
    caret: "hide",
  });
}

for (const view of views) {
  for (const theme of themes) {
    for (const width of widths) {
      test(`screenshot ${view.name} ${theme} ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.goto(addressOf(view.path));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(view.heading);

        await capture(page, `${view.name}-${theme}-${width}`);
      });
    }
  }
}

// The start screen with the demo added, kept, failed and not kept, and the message about newer
// data.
for (const state of demoStates) {
  for (const theme of themes) {
    for (const width of widths) {
      test(`screenshot ${state.name} ${theme} ${width}`, async ({ page, allowConsoleError }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await state.reach(page, allowConsoleError);
        // The focus ring of the heading or the retry button is part of the state, but blur it so
        // that two runs give the same pixels whichever element the browser drew it on.
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

        await capture(page, `${state.name}-${theme}-${width}`);
      });
    }
  }
}

for (const theme of themes) {
  for (const width of widths) {
    for (const [name, path] of [
      ["coach-today", "/"],
      ["coach-topics", "/topics"],
    ] as const) {
      test(`@req PROG-006 @req PROG-008 screenshot ${name} ${theme} ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await seedCoach(page);
        if (path === "/topics") {
          await page.goto(addressOf(path));
          await expect(page.getByRole("heading", { name: "Pack essential-4" })).toBeVisible();
        }
        await capture(page, `${name}-${theme}-${width}`);
      });
    }
  }
}
