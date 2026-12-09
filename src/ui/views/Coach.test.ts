// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packOf } from "../../storage/db/db.fixture";
import { getStore } from "../storage";
import {
  freshStorage,
  markDoneElsewhere,
  mountApp,
  resetApp,
  stubObservers,
  stubScreen,
} from "../testing/study.fixture";

beforeEach(async () => {
  resetApp();
  await freshStorage();
  stubObservers();
  stubScreen(false);
});
afterEach(() => {
  resetApp();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("@req PROG-005 @req PROG-006 @req PROG-008 @req PROG-013 @req PROG-017 shows exact mapped links and remembers edition selection", async () => {
  const store = await getStore();
  const lead = { ...packOf("essential-4"), license: "CC0" };
  const other = { ...packOf("english-4"), license: "CC0" };
  const base = packOf("golitsynsky-9");
  const drills = {
    ...base,
    license: "CC0",
    units: [
      { ...base.units[0]!, id: "7", exercises: [{ ...base.units[0]!.exercises[0]!, id: "164" }] },
    ],
  };
  await store.putPacks([lead, other, drills]);
  await mountApp("/");
  await vi.waitFor(() => expect(document.querySelector("#coach-heading")).not.toBeNull());
  await vi.waitFor(() =>
    expect(document.querySelector('a[href="/study/golitsynsky-9/7?ex=164"]')).not.toBeNull(),
  );
  const select = document.querySelector<HTMLSelectElement>("select")!;
  select.value = "english-4";
  select.dispatchEvent(new Event("change"));
  await vi.waitFor(async () => expect(await store.getSetting("coachBook")).toBe("english-4"));
  expect(document.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(0);
});

it("@req PROG-008 @req PROG-017 keeps a weak link usable and saves the chosen topic", async () => {
  const store = await getStore();
  const base = packOf("essential-4");
  const unit = base.units[0]!;
  const lead = {
    ...base,
    license: "CC0",
    units: [
      {
        ...unit,
        id: "6",
        title: "Synthetic six",
        exercises: [{ ...unit.exercises[0]!, id: "6.1" }],
      },
    ],
  };
  const drillBase = packOf("golitsynsky-9");
  const drills = {
    ...drillBase,
    license: "CC0",
    units: [
      {
        ...drillBase.units[0]!,
        id: "7",
        exercises: [{ ...drillBase.units[0]!.exercises[0]!, id: "177" }],
      },
    ],
  };
  await store.putPacks([lead, drills]);
  const { router } = await mountApp("/topics");
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Тема может не совпадать с упражнениями"),
  );
  expect(document.querySelector('a[href="/study/golitsynsky-9/7?ex=177"]')).not.toBeNull();
  const button = [...document.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Synthetic six"),
  )!;
  button.click();
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/"));
  expect(await store.getSetting("coachFocus")).toEqual({ "essential-4": "6" });
});

it("@req PROG-006 resumes at the unfinished drill after the lead is complete", async () => {
  const store = await getStore();
  const lead = { ...packOf("essential-4"), license: "CC0" };
  const base = packOf("golitsynsky-9");
  const drills = {
    ...base,
    license: "CC0",
    units: [
      { ...base.units[0]!, id: "7", exercises: [{ ...base.units[0]!.exercises[0]!, id: "164" }] },
    ],
  };
  await store.putPacks([lead, drills]);
  await markDoneElsewhere("essential-4", "1.1");
  await mountApp("/");
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll("a")]
        .find((link) => link.textContent === "Открыть раздел")
        ?.getAttribute("href"),
    ).toBe("/study/golitsynsky-9/7?ex=164"),
  );
});

it("@req PROG-016 @req PROG-008 shows a lead-only pass before import and optional done counts after import", async () => {
  const store = await getStore();
  const base = packOf("essential-4");
  const unit = base.units[0]!;
  await store.putPacks([
    {
      ...base,
      license: "CC0",
      units: [
        unit,
        {
          ...unit,
          id: "9",
          title: "Empty mapping",
          exercises: [{ ...unit.exercises[0]!, id: "9.1" }],
        },
      ],
    },
  ]);
  await markDoneElsewhere("essential-4", "1.1");
  await markDoneElsewhere("essential-4", "9.1");
  const { router } = await mountApp("/");
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Добавьте Голицынского для практики"),
  );
  expect(document.body.textContent?.match(/Пройдена без упражнений/g)).toHaveLength(1);
  await router.push("/topics");
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Добавьте Голицынского для практики"),
  );
  expect(document.body.textContent?.match(/Пройдена без упражнений/g)).toHaveLength(1);
  resetApp();
  const drillBase = packOf("golitsynsky-9");
  const drill = drillBase.units[0]!;
  await store.putPacks([
    {
      ...drillBase,
      license: "CC0",
      units: [
        {
          ...drill,
          id: "7",
          exercises: [
            { ...drill.exercises[0]!, id: "164" },
            { ...drill.exercises[0]!, id: "165" },
          ],
        },
      ],
    },
  ]);
  await markDoneElsewhere("golitsynsky-9", "164");
  await mountApp("/topics");
  await vi.waitFor(() => expect(document.body.textContent).toContain("практика 1 из 2"));
  expect(document.body.textContent).toContain("Пройдена без упражнений");
  expect(document.body.textContent).not.toContain("Добавьте Голицынского");
});
