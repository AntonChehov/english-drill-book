import { databaseName } from "./demo";
import { expect, test } from "./study";
import { addressOf } from "./views";
test.use({ serviceWorkers: "allow" });

const packOf = (id: string, unit: string, title: string, exercise: string) => ({
  kind: "pack",
  schemaVersion: 1,
  id,
  version: "1.0.0",
  title: `Pack ${id}`,
  language: "en",
  original: true,
  license: "CC0",
  units: [
    {
      id: unit,
      title,
      exercises: [
        {
          id: exercise,
          type: "items",
          task: "Choose a colour.",
          items: [{ id: "1", accept: ["blue"] }],
        },
      ],
    },
  ],
});

test("@req PROG-005 @req PROG-006 @req PROG-008 @req PROG-009 @req PROG-013 @req PROG-017 keyboard focus, edition selection and weak drill links coexist with the demo", async ({
  page,
  context,
}) => {
  await page.goto(addressOf("/"));
  const packs = [
    packOf("essential-4", "6", "Synthetic six", "6.1"),
    packOf("english-4", "1", "Synthetic one", "1.1"),
    packOf("golitsynsky-9", "7", "Synthetic drills", "177"),
  ];
  await page.evaluate(
    async ({ name, storedPacks }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(name);
        request.addEventListener("success", () => resolve(request.result));
        request.addEventListener("error", () => reject(request.error));
      });
      const tx = db.transaction("packs", "readwrite");
      for (const pack of storedPacks) tx.objectStore("packs").put(pack);
      await new Promise<void>((resolve, reject) => {
        tx.addEventListener("complete", () => resolve());
        tx.addEventListener("error", () => reject(tx.error));
      });
      db.close();
    },
    { name: databaseName, storedPacks: packs },
  );
  await page.reload();
  const coach = page.getByRole("region", { name: "Учебный план" });
  await expect(coach.getByText("Тема может не совпадать с упражнениями")).toBeVisible();
  await expect(coach.getByRole("link", { name: /Упр\. 177/ })).toHaveAttribute(
    "href",
    /study\/golitsynsky-9\/7\?ex=177/u,
  );
  await coach.getByLabel("Книга").selectOption("english-4");
  await page.reload();
  await expect(coach.getByLabel("Книга")).toHaveValue("english-4");
  await coach.getByLabel("Книга").selectOption("essential-4");
  await coach.getByRole("link", { name: "другая тема" }).focus();
  await page.keyboard.press("Enter");
  const topic = page.getByRole("button", { name: /Synthetic six/ });
  await topic.focus();
  await page.keyboard.press("Enter");
  await expect(coach.getByRole("heading", { name: "Synthetic six" })).toBeVisible();
  await page.reload();
  await expect(coach.getByRole("heading", { name: "Synthetic six" })).toBeVisible();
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
