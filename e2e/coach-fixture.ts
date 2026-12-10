import type { Page } from "@playwright/test";
import { databaseName } from "./demo";
import { expect } from "./fixtures";
import { addressOf } from "./views";

const exercise = (id: string) => ({
  id,
  type: "items",
  task: "Choose a colour.",
  items: [{ id: "1", accept: ["blue"] }],
});

const pack = (
  id: string,
  units: {
    id: string;
    title: string;
    exercises: {
      id: string;
      type: string;
      task: string;
      items: { id: string; accept: string[] }[];
    }[];
  }[],
) => ({
  kind: "pack",
  schemaVersion: 1,
  id,
  version: "1.0.0",
  title: `Pack ${id}`,
  language: "en",
  original: true,
  license: "CC0",
  units,
});

export const coachPacks = [
  pack("essential-4", [
    { id: "6", title: "Synthetic six", exercises: [exercise("6.1")] },
    { id: "7", title: "Synthetic seven", exercises: [exercise("7.1")] },
    { id: "9", title: "Synthetic nine", exercises: [exercise("9.1")] },
  ]),
  pack("english-4", [
    { id: "1", title: "Synthetic one", exercises: [exercise("1.1")] },
    { id: "2", title: "Synthetic two", exercises: [exercise("2.1")] },
  ]),
  pack("golitsynsky-9", [
    { id: "7", title: "Synthetic drills", exercises: [exercise("177"), exercise("176")] },
  ]),
];

export async function seedCoach(page: Page, includeDrills = true) {
  await page.goto(addressOf("/"));
  await page.evaluate(
    async ({ name, packs }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.addEventListener("success", () => resolve(request.result));
        request.addEventListener("error", () => reject(request.error));
      });
      const tx = db.transaction("packs", "readwrite");
      for (const item of packs) tx.objectStore("packs").put(item);
      await new Promise<void>((resolve, reject) => {
        tx.addEventListener("complete", () => resolve());
        tx.addEventListener("error", () => reject(tx.error));
      });
      db.close();
    },
    { name: databaseName, packs: includeDrills ? coachPacks : coachPacks.slice(0, 2) },
  );
  await page.reload();
  await expect(page.getByRole("region", { name: "Сегодня: учебный план" })).toBeVisible();
}
