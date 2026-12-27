// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packOf } from "../../storage/db/db.fixture";
import { getStore } from "../storage";
import { useLibrary } from "../library/library";
import {
  demoPacks,
  demoChecked,
  flushPromises,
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
  await markDoneElsewhere("english-4", "1.1");
  await markDoneElsewhere("golitsynsky-9", "164");
  await mountApp("/");
  await vi.waitFor(() => expect(document.querySelector("#coach-heading")).not.toBeNull());
  await vi.waitFor(() =>
    expect(document.querySelector('a[href="/study/golitsynsky-9/7?ex=164"]')).not.toBeNull(),
  );
  await vi.waitFor(() => {
    const editions = document.querySelectorAll<HTMLButtonElement>(".edition");
    expect(editions).toHaveLength(2);
    expect(editions[0]!.getAttribute("aria-pressed")).toBe("true");
    expect(editions[0]!.textContent).toContain("0 / 1 тем");
    expect(editions[1]!.textContent).toContain("1 / 1 тем");
  });
  const editions = document.querySelectorAll<HTMLButtonElement>(".edition");
  editions[1]!.click();
  await vi.waitFor(async () => expect(await store.getSetting("coachBook")).toBe("english-4"));
  await vi.waitFor(() => {
    expect(editions[1]!.getAttribute("aria-pressed")).toBe("true");
    expect(editions[0]!.textContent).toContain("0 / 1 тем");
    expect(editions[1]!.textContent).toContain("1 / 1 тем");
  });
  resetApp();
  await mountApp("/");
  await vi.waitFor(() => {
    const reloaded = document.querySelectorAll<HTMLButtonElement>(".edition");
    expect(reloaded).toHaveLength(2);
    expect(reloaded[1]!.getAttribute("aria-pressed")).toBe("true");
    expect(reloaded[0]!.textContent).toContain("0 / 1 тем");
    expect(reloaded[1]!.textContent).toContain("1 / 1 тем");
  });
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
        .find((link) => link.textContent === "Открыть юнит")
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
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain("Добавьте Голицынского для практики");
    expect(document.body.textContent?.match(/Пройдена без упражнений/g)).toHaveLength(1);
  });
  await router.push("/topics");
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain("Добавьте Голицынского для практики");
    expect(document.body.textContent?.match(/Пройдена без упражнений/g)).toHaveLength(1);
  });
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
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain("практика 1 из 2");
    expect(document.body.textContent).toContain("Пройдена без упражнений");
    expect(document.body.textContent).not.toContain("Добавьте Голицынского");
  });
});

it("@req PROG-006 @req PROG-013 shows one shared Murphy goal and updates after another tab", async () => {
  const store = await getStore();
  await store.putPacks([
    ...demoPacks,
    { ...packOf("essential-4"), license: "CC0" },
    { ...packOf("english-4"), license: "CC0" },
    { ...packOf("golitsynsky-9"), license: "CC0" },
  ]);
  await mountApp("/");
  await vi.waitFor(() => expect(document.querySelectorAll(".edition")).toHaveLength(2));
  const goal = document.querySelector<HTMLElement>('[aria-labelledby="coach-goal-heading"]')!;
  expect(document.querySelectorAll('[aria-labelledby="coach-goal-heading"]')).toHaveLength(1);
  expect(document.querySelector('[aria-labelledby="goal-heading"]')).not.toBeNull();
  expect(goal.textContent).toContain("Цель по учебникам Мёрфи");
  expect(goal.textContent).toContain("A2 → B2");
  expect(goal.textContent).toContain("оба учебника Мёрфи");
  expect(goal.textContent).toContain("независимо от упражнений Голицынского");
  expect(goal.textContent).toContain("все 260 юнитов");
  expect(goal.querySelector(".rung")?.textContent).toContain("0 из 60 юнитов · 0%");
  await markDoneElsewhere("english-4", "1.1");
  window.dispatchEvent(new Event("focus"));
  await vi.waitFor(() =>
    expect(goal.querySelector(".rung")?.textContent).toContain("1 из 60 юнитов · 2%"),
  );
  document.querySelectorAll<HTMLButtonElement>(".edition")[1]!.click();
  await vi.waitFor(() =>
    expect(document.querySelectorAll(".edition")[1]!.getAttribute("aria-pressed")).toBe("true"),
  );
  expect(goal.querySelector(".rung")?.textContent).toContain("1 из 60 юнитов · 2%");
});

it.each([
  ["empty", []],
  ["demo", demoPacks],
  ["drills", [{ ...packOf("golitsynsky-9"), license: "CC0" }]],
] as const)(
  "@req PROG-013 reads Coach settings only after adding Murphy to %s",
  async (_name, packs) => {
    const store = await getStore();
    await store.putPacks(packs);
    await store.putSetting("coachBook", "english-4");
    const getSetting = vi.spyOn(store, "getSetting");
    await mountApp("/");
    await demoChecked();
    window.dispatchEvent(new Event("focus"));
    await flushPromises();
    const coachReads = () =>
      getSetting.mock.calls.filter(([key]) =>
        ["coachBook", "coachFocus", "coachExempt"].includes(key),
      );
    expect(coachReads()).toHaveLength(0);

    await useLibrary().add([
      { ...packOf("essential-4"), license: "CC0" },
      { ...packOf("english-4"), license: "CC0" },
    ]);
    await vi.waitFor(() =>
      expect(document.querySelectorAll(".edition")[1]?.getAttribute("aria-pressed")).toBe("true"),
    );
    const reads = coachReads();
    expect(reads).toHaveLength(3);
    expect(reads.map(([key]) => key)).toEqual(
      expect.arrayContaining(["coachBook", "coachExempt", "coachFocus"]),
    );
  },
);

it("@req PROG-006 does not show a Murphy goal for drills alone", async () => {
  const store = await getStore();
  await store.putPacks([{ ...packOf("golitsynsky-9"), license: "CC0" }]);
  await mountApp("/");
  await vi.waitFor(() => expect(document.body.textContent).toContain("golitsynsky-9"));
  expect(document.querySelector("#coach-goal-heading")).toBeNull();
});

it("@req PROG-013 preserves the selected edition when saving fails", async () => {
  const store = await getStore();
  await store.putPacks([
    { ...packOf("essential-4"), license: "CC0" },
    { ...packOf("english-4"), license: "CC0" },
  ]);
  await mountApp("/");
  await vi.waitFor(() => expect(document.querySelectorAll(".edition")).toHaveLength(2));
  const goal = document.querySelector('[aria-labelledby="coach-goal-heading"]')!;
  const before = goal.textContent;
  vi.spyOn(store, "putSetting").mockRejectedValueOnce(new Error("disk"));
  document.querySelectorAll<HTMLButtonElement>(".edition")[1]!.click();
  await vi.waitFor(() =>
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("Выбор книги"),
  );
  expect(document.querySelectorAll(".edition")[0]!.getAttribute("aria-pressed")).toBe("true");
  expect(goal.textContent).toBe(before);
});

it("@req PROG-006 @req PROG-009 shows a single edition, accessible chips and Coach checklist beside the demo", async () => {
  const store = await getStore();
  await store.putPacks([...demoPacks, { ...packOf("essential-4"), license: "CC0" }]);
  await mountApp("/");
  await vi.waitFor(() => expect(document.querySelectorAll(".edition")).toHaveLength(1));
  expect(document.querySelector(".edition")?.textContent).toContain("0 / 1 тем");
  expect(document.querySelector(".coach .chip")?.getAttribute("aria-label")).toContain(
    "не сделано",
  );
  expect(document.querySelectorAll(".checklist input")).toHaveLength(5);
  expect(document.querySelector(".checklist")?.textContent).toContain("Говорение");
  expect(document.querySelector(".coach")?.textContent).toContain("Добавьте Голицынского");
});

it("@req PROG-009 keeps Coach ticks by day, including after reload", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date(2026, 2, 10, 12));
    const store = await getStore();
    await store.putPacks([{ ...packOf("essential-4"), license: "CC0" }]);
    await mountApp("/");
    await vi.waitFor(() => expect(document.querySelectorAll(".checklist input")).toHaveLength(5));
    const box = document.querySelector<HTMLInputElement>(".checklist input")!;
    box.checked = true;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    await vi.waitFor(async () => expect(await store.getDayTicks("2026-03-10")).toContain("words"));
    resetApp();
    await mountApp("/");
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLInputElement>(".checklist input")?.checked).toBe(true),
    );
    vi.setSystemTime(new Date(2026, 2, 11, 12));
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() =>
      expect(document.querySelector<HTMLInputElement>(".checklist input")?.checked).toBe(false),
    );
  } finally {
    vi.useRealTimers();
  }
});

it("@req PROG-006 shows extra drills, done names, and the completed state", async () => {
  const store = await getStore();
  const lead = { ...packOf("essential-4"), license: "CC0" };
  const base = packOf("golitsynsky-9");
  const exercise = base.units[0]!.exercises[0]!;
  const drills = {
    ...base,
    license: "CC0",
    units: [
      {
        ...base.units[0]!,
        id: "7",
        exercises: ["164", "165", "163"].map((id) => ({ ...exercise, id })),
      },
    ],
  };
  await store.putPacks([lead, drills]);
  await markDoneElsewhere("essential-4", "1.1");
  await mountApp("/");
  await vi.waitFor(() => {
    expect(document.querySelector(".coach")?.textContent).toContain("можно больше: подобрано 3");
    expect(document.querySelector('.coach a[aria-label="Упражнение 1.1, сделано"]')).not.toBeNull();
  });
  resetApp();
  await markDoneElsewhere("golitsynsky-9", "164");
  await markDoneElsewhere("golitsynsky-9", "165");
  await mountApp("/");
  await vi.waitFor(() =>
    expect(document.querySelector(".coach")?.textContent).toContain("Все темы книги пройдены"),
  );
  expect(document.querySelector(".edition")?.textContent).toContain("1 / 1 тем");
});
