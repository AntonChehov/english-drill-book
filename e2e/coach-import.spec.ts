import hashes from "../src/domain/books/own-hashes.json" with { type: "json" };
import { seedCoach } from "./coach-fixture";
import { golitsynskyFixture } from "./golitsynsky-fixture";
import { expect, test } from "./study";

test("@req PROG-016 @req PROG-008 manual credit remains passed through a real drill import and reload", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const exercisePdf = Buffer.from(await golitsynskyFixture("exercises")).toString("base64");
  const keyPdf = Buffer.from(await golitsynskyFixture("keys")).toString("base64");
  await page.addInitScript(
    ({ exercises, keys, expected }) => {
      // oxlint-disable-next-line unicorn/consistent-function-scoping
      const decode = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
      const practice = decode(exercises);
      const answers = decode(keys);
      const digest = crypto.subtle.digest.bind(crypto.subtle);
      crypto.subtle.digest = async (algorithm, data) => {
        const bytes =
          data instanceof ArrayBuffer
            ? new Uint8Array(data)
            : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        const same = (other: Uint8Array) =>
          bytes.length === other.length && bytes.every((value, index) => value === other[index]);
        const hash = same(practice)
          ? expected.exercises
          : same(answers)
            ? expected.keys
            : undefined;
        return hash
          ? Uint8Array.from(hash.match(/../g)!, (pair) => parseInt(pair, 16)).buffer
          : digest(algorithm, data);
      };
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "isSameEntry", {
        configurable: true,
        value: async function (this: { name: string }, other: { name: string }) {
          return this.name === other.name;
        },
      });
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "getFile", {
        configurable: true,
        value: async function (this: { name: string }) {
          return new File([this.name === "practice.pdf" ? practice : answers], this.name);
        },
      });
      // oxlint-disable-next-line no-extend-native
      Object.defineProperty(Object.prototype, "queryPermission", {
        configurable: true,
        value: async () => "granted",
      });
      const names = ["practice.pdf", "answers.pdf"];
      Object.defineProperty(window, "showOpenFilePicker", {
        value: async () => [{ kind: "file", name: names.shift() }],
      });
    },
    { exercises: exercisePdf, keys: keyPdf, expected: hashes["golitsynsky-9"] },
  );
  await seedCoach(page, false);
  const coach = page.getByRole("region", { name: "Сегодня: учебный план" });
  await coach.getByRole("link", { name: "Открыть юнит" }).click();
  const lead = page.locator('[id="ex-6-1"]');
  await lead.getByRole("button", { name: "Выполнить упражнение" }).click();
  await expect(lead).toContainText("✓ Сделано");
  await page.getByRole("link", { name: "Сегодня", exact: true }).click();
  await expect(coach).toContainText("Пройдена без упражнений");
  await expect(coach).toContainText("Добавьте Голицынского");
  await page.getByRole("link", { name: "Библиотека", exact: true }).click();
  await page.getByRole("button", { name: "Добавить свою книгу" }).click();
  await page.getByRole("combobox", { name: "Издание", exact: true }).selectOption("golitsynsky-9");
  await page.getByRole("button", { name: "Выбрать PDF упражнений" }).click();
  await page.getByRole("button", { name: "Выбрать PDF ключей" }).click();
  await page.getByRole("button", { name: "Сохранить выбор" }).click();
  await page.getByRole("button", { name: "Прочитать и добавить" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Книга добавлена" })).toBeVisible({
    timeout: 60_000,
  });
  await page.getByRole("link", { name: "Темы", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Темы" })).toBeVisible();
  const section = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Pack essential-4" }) });
  const topic = section.getByRole("listitem").filter({ hasText: "Synthetic six" });
  await expect(topic).toContainText("✓ пройдена");
  await expect(topic).toContainText("Пройдена без упражнений");
  const drill = topic.getByRole("link", { name: /Упр\. 177/ });
  await drill.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/study\/golitsynsky-9\/7\?ex=177/u);
  const exercise = page.locator('[id="ex-177"]');
  await exercise.getByRole("button", { name: "Выполнить упражнение" }).click();
  await expect(exercise).toContainText("✓ Сделано");
  await page.getByRole("link", { name: "Темы", exact: true }).click();
  await expect(topic).toContainText("практика 1 из 1");
  await page.reload();
  await expect(topic).toContainText("✓ пройдена");
  await expect(topic).toContainText("практика 1 из 1");
  await expect(topic.getByRole("button", { name: /Synthetic six/ })).toHaveCount(0);
});
