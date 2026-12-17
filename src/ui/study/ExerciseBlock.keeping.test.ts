// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newAttempt } from "../../domain/progress";
import { StorageError } from "../../storage/db/errors";
import { getStore } from "../storage";
import * as clock from "./ids";
import {
  buttonNamed,
  click,
  demoPacks,
  exerciseOf,
  fieldOf,
  flushPromises,
  freshStorage,
  markDoneElsewhere,
  mountStudy,
  seededStore,
  stubObservers,
  stubScreen,
  textOf,
  type,
  statusOf,
} from "../testing/study.fixture";

vi.mock("../../storage/pdf/render", () => ({
  openPdf: async () => ({
    count: 12,
    size: async () => ({ width: 595, height: 842 }),
    draw: async () => undefined,
    destroy: () => undefined,
  }),
}));

const drills = "/study/demo-drills/1";

async function revealTextElsewhere() {
  const attempt = newAttempt({
    id: "00000000-0000-4000-8000-000000000001",
    at: "2026-01-01T10:00:00.000Z",
    pack: { id: "demo-course", version: "1.0.0" },
    exercise: "2.3",
    action: "reveal",
    answers: {},
    results: {},
    revealed: ["text"],
    complete: false,
  });
  await (await getStore()).appendAttempt(attempt);
}

beforeEach(async () => {
  await freshStorage();
  stubObservers();
  stubScreen(false);
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array([1])));
  await seededStore();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("drafts", () => {
  it("@req PLAY-005 answers typed are saved once typing pauses and are back when the unit is reopened", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { app } = await mountStudy(drills);
    const field = fieldOf(exerciseOf("1.1"), "1");

    await type(field, "Are you");
    expect(await (await getStore()).getDraft("demo-drills", "1.1")).toBeUndefined();
    await vi.advanceTimersByTimeAsync(400);

    await vi.waitFor(async () =>
      expect((await (await getStore()).getDraft("demo-drills", "1.1"))?.answers).toEqual({
        "1": "Are you",
      }),
    );
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy(drills);
    expect(fieldOf(exerciseOf("1.1"), "1").value).toBe("Are you");
  });

  it("@req PLAY-005 an answer typed is kept when the screen is left at once", async () => {
    const { app } = await mountStudy(drills);
    await type(fieldOf(exerciseOf("1.1"), "1"), "Are you");

    app.unmount();

    await vi.waitFor(async () =>
      expect((await (await getStore()).getDraft("demo-drills", "1.1"))?.answers).toEqual({
        "1": "Are you",
      }),
    );
  });

  it("@req DATA-004 a draft that cannot be written is said so in the header", async () => {
    await mountStudy(drills);
    vi.spyOn(await getStore(), "putDraft").mockRejectedValue(new StorageError("quota"));
    const field = fieldOf(exerciseOf("1.1"), "1");

    await type(field, "Are you");
    field.dispatchEvent(new FocusEvent("blur"));

    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Не удалось сохранить черновик"),
    );
  });
});

describe("a result that cannot be kept", () => {
  it("@req PLAY-006 keeps later edits, including editing back, while a draft write and check are in flight", async () => {
    const { app } = await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector("textarea")!;
    const store = await getStore();
    const put = store.putDraft.bind(store);
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = false;
    vi.spyOn(store, "putDraft").mockImplementationOnce(async (...args) => {
      started = true;
      await waiting;
      return put(...args);
    });
    await type(field, "Omar runs");
    field.dispatchEvent(new FocusEvent("blur"));
    await vi.waitFor(() => expect(started).toBe(true));
    await click(buttonNamed("Проверить", exercise));
    await type(field, "Omar lives");
    await type(field, "Omar runs");
    field.dispatchEvent(new FocusEvent("blur"));
    release();
    await vi.waitFor(async () => {
      expect((await store.getAttempts("demo-course", "2.3")).length).toBe(1);
      expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar runs");
    });
    expect(exercise.querySelector(".text-diff")).toBeNull();
    expect(document.querySelector('p.visually-hidden[role="status"]')?.textContent).not.toContain(
      "Упражнение 2.3: неверно",
    );
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    expect(exerciseOf("2.3").querySelector("textarea")!.value).toBe("Omar runs");
    expect(exerciseOf("2.3").querySelector(".text-diff")).toBeNull();
  });

  it("@req PLAY-006 preserves an edit made while the check is committing", async () => {
    const { app } = await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector("textarea")!;
    const store = await getStore();
    const append = store.appendTextAttempt.bind(store);
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = false;
    vi.spyOn(store, "appendTextAttempt").mockImplementationOnce(async (...args) => {
      started = true;
      await waiting;
      return append(...args);
    });
    await type(field, "Omar runs");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() => expect(started).toBe(true));
    await type(field, "Omar lives");
    field.dispatchEvent(new FocusEvent("blur"));
    release();
    await vi.waitFor(async () =>
      expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar lives"),
    );
    expect(exercise.querySelector(".text-diff")).toBeNull();
    expect(document.querySelector('p.visually-hidden[role="status"]')?.textContent).not.toContain(
      "Упражнение 2.3: неверно",
    );
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    expect(exerciseOf("2.3").querySelector("textarea")!.value).toBe("Omar lives");
    expect(exerciseOf("2.3").querySelector(".text-diff")).toBeNull();
    await click(buttonNamed("Проверить", exerciseOf("2.3")));
    await vi.waitFor(() =>
      expect(document.querySelector('p.visually-hidden[role="status"]')?.textContent).toContain(
        "Упражнение 2.3: неверно",
      ),
    );
  });

  it("@req PLAY-012 retries a text check without showing an unsaved result", async () => {
    await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    vi.spyOn(await getStore(), "appendTextAttempt").mockRejectedValueOnce(
      new StorageError("quota"),
    );
    await type(exercise.querySelector("textarea")!, "Omar runs");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("на устройстве не хватает места"));
    expect(exercise.querySelector(".text-diff")).toBeNull();
    expect((await (await getStore()).getDraft("demo-course", "2.3"))?.answers.text).toBe(
      "Omar runs",
    );
    await click(buttonNamed("Повторить", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("Неверно"));
    expect(exercise.querySelector(".text-diff")).not.toBeNull();
    expect(await (await getStore()).getDraft("demo-course", "2.3")).toBeUndefined();
  });

  it("@req PLAY-012 retries a failed check with its original model version after a pack refresh", async () => {
    await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const store = await getStore();
    vi.spyOn(store, "appendTextAttempt").mockRejectedValueOnce(new StorageError("quota"));
    await type(exercise.querySelector("textarea")!, "Omar runs");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("на устройстве не хватает места"));
    expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar runs");

    const current = structuredClone(demoPacks[0]!);
    const text = current.units.flatMap((unit) => unit.exercises).find((item) => item.id === "2.3")!;
    if (text.type !== "text") throw new Error("Expected a text exercise");
    const updated = {
      ...current,
      version: "1.3.0",
      units: current.units.map((unit) => ({
        ...unit,
        exercises: unit.exercises.map((item) =>
          item.id === "2.3"
            ? {
                ...text,
                prompt: `${text.prompt} New sentence.`,
                model: `${text.model} New sentence.`,
              }
            : item,
        ),
      })),
    };
    await store.putPacks([updated]);
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("New sentence."));
    await click(buttonNamed("Повторить", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("Неверно"));
    expect(exercise.querySelector(".text-diff")).toBeNull();
    expect((await store.getAttempts("demo-course", "2.3"))[0]?.packVersion).toBe(current.version);
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() =>
      expect(exercise.querySelector(".text-diff")?.textContent).toContain("New"),
    );
  });

  it("@req DATA-004 is not shown as kept; the exercise says why and the check is repeated by a button", async () => {
    await mountStudy(drills);
    const exercise = exerciseOf("1.1");
    const store = await getStore();
    vi.spyOn(store, "appendAttempt").mockRejectedValueOnce(new StorageError("quota"));
    await type(fieldOf(exercise, "1"), "Are you ready");

    await click(buttonNamed("Проверить", exercise));

    await vi.waitFor(() => expect(textOf(exercise)).toContain("на устройстве не хватает места"));
    expect(textOf(exercise)).not.toContain("Верно");
    await click(buttonNamed("Повторить", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("Верно"));
    expect(textOf(exercise)).not.toContain("не хватает места");
  });

  it("@req DATA-004 says when the browser forbids the site to keep data", async () => {
    await mountStudy(drills);
    const exercise = exerciseOf("1.2");
    vi.spyOn(await getStore(), "appendAttempt").mockRejectedValueOnce(
      new StorageError("unavailable"),
    );

    await click(buttonNamed("Выполнить упражнение", exercise));

    await vi.waitFor(() =>
      expect(textOf(exercise)).toContain("не разрешает этому сайту хранить данные"),
    );
    expect(statusOf(exercise)).not.toContain("Сделано");
  });

  it("@req DATA-004 a revealed key is not shown when it could not be kept", async () => {
    await mountStudy(drills);
    const exercise = exerciseOf("1.1");
    vi.spyOn(await getStore(), "appendAttempt").mockRejectedValueOnce(new Error("disk"));

    await click(buttonNamed("Действия: пункт 1", exercise));
    await click(buttonNamed("Показать ответ", exercise));

    await vi.waitFor(() => expect(textOf(exercise)).toContain("не удалось записать"));
    expect(textOf(exercise)).not.toContain("Ответ: Are you ready");
  });
});

async function failedEdit() {
  await mountStudy(drills);
  const exercise = exerciseOf("1.1");
  await type(fieldOf(exercise, "1"), "Are you ready");
  await click(buttonNamed("Проверить", exercise));
  await vi.waitFor(() => expect(textOf(exercise)).toContain("Верно"));
  await click(buttonNamed("Ключ: пункт 1", exercise));
  await click(buttonNamed("Исправить ключ", exercise));
  const editor = exercise.querySelector<HTMLInputElement>(".key-editor input")!;
  await type(editor, "A new answer");
  vi.spyOn(await getStore(), "appendAttempt").mockRejectedValueOnce(new StorageError("quota"));
  await click(buttonNamed("Сохранить", exercise));
  await vi.waitFor(() => expect(textOf(exercise)).toContain("не удалось сохранить"));
  return { exercise, editor };
}

describe("@req PLAY-022 a failed key edit", () => {
  it("keeps the draft and retry after an unrelated reveal, then saves only that draft", async () => {
    const { exercise, editor } = await failedEdit();
    await click(buttonNamed("Действия: пункт 1", exercise));
    await click(buttonNamed("Показать ответ", exercise));
    await vi.waitFor(() => expect(textOf(exercise)).toContain("Ответ:"));
    expect(editor.value).toBe("A new answer");
    expect(exercise.contains(editor)).toBe(true);
    await click(buttonNamed("Повторить", exercise));
    await vi.waitFor(() => expect(exercise.contains(editor)).toBe(false));
    expect(
      (await (await getStore()).getAttempts("demo-drills", "1.1")).filter(
        ({ action }) => action === "key-correction",
      ),
    ).toHaveLength(1);
  });

  it("cancelling discards the failed edit and leaves no retry that could save it", async () => {
    const { exercise, editor } = await failedEdit();
    await click(buttonNamed("Отмена", exercise));
    expect(exercise.contains(editor)).toBe(false);
    expect(textOf(exercise)).not.toContain("Повторить");
    expect(
      (await (await getStore()).getAttempts("demo-drills", "1.1")).some(
        ({ action }) => action === "key-correction",
      ),
    ).toBe(false);
  });
});

it("@req DATA-008 keeps the key editor retryable at the last representable timestamp", async () => {
  const store = await getStore();
  await store.appendAttempt(
    newAttempt({
      id: "00000000-0000-4000-8000-000000000001",
      at: "9999-12-31T23:59:59.999Z",
      pack: { id: "demo-drills", version: "1.0.0" },
      exercise: "1.1",
      action: "check",
      answers: { "1": "original answer" },
      results: { "1": "bad" },
      complete: false,
    }),
  );
  await mountStudy(drills);
  const exercise = exerciseOf("1.1");
  await click(buttonNamed("Ключ: пункт 1", exercise));
  await click(buttonNamed("Исправить ключ", exercise));
  const editor = exercise.querySelector<HTMLInputElement>(".key-editor input")!;
  await type(editor, "another answer");
  await click(buttonNamed("Сохранить", exercise));
  await vi.waitFor(() => expect(textOf(exercise)).toContain("не удалось сохранить"));
  expect(editor.value).toBe("another answer");
  expect(buttonNamed("Повторить", exercise)).not.toBeNull();
  await click(buttonNamed("Повторить", exercise));
  await vi.waitFor(() => expect(textOf(exercise)).toContain("не удалось сохранить"));
  expect(await store.getAttempts("demo-drills", "1.1")).toHaveLength(1);
});

it("@req PLAY-022 locks the key editor while its own save is pending", async () => {
  await mountStudy(drills);
  const exercise = exerciseOf("1.1");
  await type(fieldOf(exercise, "1"), "Are you ready");
  await click(buttonNamed("Проверить", exercise));
  await vi.waitFor(() => expect(textOf(exercise)).toContain("Верно"));
  await click(buttonNamed("Ключ: пункт 1", exercise));
  await click(buttonNamed("Исправить ключ", exercise));
  const editor = exercise.querySelector<HTMLInputElement>(".key-editor input")!;
  await type(editor, "first draft");
  const store = await getStore();
  const append = store.appendAttempt.bind(store);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const spy = vi.spyOn(store, "appendAttempt").mockImplementation(async (...args) => {
    await gate;
    return append(...args);
  });
  await click(buttonNamed("Сохранить", exercise));
  await vi.waitFor(() => expect(editor.disabled).toBe(true));
  expect(buttonNamed("Отмена", exercise).disabled).toBe(true);
  editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  editor.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  expect(exercise.contains(editor)).toBe(true);
  expect(editor.value).toBe("first draft");
  expect(spy).toHaveBeenCalledOnce();
  release();
  await vi.waitFor(() => expect(exercise.contains(editor)).toBe(false));
  expect((await store.getAttempts("demo-drills", "1.1")).at(-1)?.correction?.answer).toBe(
    "first draft",
  );
});

describe("another tab", () => {
  it.each(["loaded", "field-blur", "window-blur"])(
    "@req DATA-012 a passive focused field does not overwrite another tab's oversized draft (%s)",
    async (previousFocus) => {
      const store = await getStore();
      await store.putDraft({
        pack: "demo-course",
        exercise: "2.3",
        answers: { text: "Omar runs" },
      });
      const { app } = await mountStudy("/study/demo-course/2");
      const exercise = exerciseOf("2.3");
      const field = exercise.querySelector("textarea")!;
      if (previousFocus !== "loaded") {
        await type(field, "Mira talks");
        if (previousFocus === "field-blur") field.blur();
        else window.dispatchEvent(new Event("blur"));
      }
      await vi.waitFor(async () =>
        expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe(
          previousFocus === "loaded" ? "Omar runs" : "Mira talks",
        ),
      );
      field.focus();
      const answer = "a".repeat(10_001);
      await store.putDraft({ pack: "demo-course", exercise: "2.3", answers: { text: answer } });
      await revealTextElsewhere();
      const put = vi.spyOn(store, "putDraft");
      window.dispatchEvent(new Event("focus"));
      await vi.waitFor(() => expect(exercise.querySelector(".sample-text")).not.toBeNull());
      expect(field.value).toBe(answer);
      expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe(answer);
      app.unmount();
      await flushPromises();
      expect(put).not.toHaveBeenCalled();
      document.body.innerHTML = "";
      await mountStudy("/study/demo-course/2");
      expect(exerciseOf("2.3").querySelector("textarea")!.value).toBe(answer);
    },
  );

  it("@req DATA-012 keeps locally typed text when another tab writes and reveals", async () => {
    const { app } = await mountStudy("/study/demo-course/2");
    const store = await getStore();
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector("textarea")!;
    await type(field, "Omar types");
    await vi.waitFor(async () =>
      expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar types"),
    );
    const answer = "a".repeat(10_001);
    await store.putDraft({ pack: "demo-course", exercise: "2.3", answers: { text: answer } });
    await revealTextElsewhere();
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(exercise.querySelector(".sample-text")).not.toBeNull());
    expect(field.value).toBe("Omar types");
    await vi.waitFor(async () =>
      expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar types"),
    );
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    expect(exerciseOf("2.3").querySelector("textarea")!.value).toBe("Omar types");
  });

  it("@req PLAY-006 does not recreate a consumed draft from a focused, unchanged copy", async () => {
    const store = await getStore();
    await store.putDraft({
      pack: "demo-course",
      exercise: "2.3",
      answers: { text: "Omar runs" },
    });
    const { app } = await mountStudy("/study/demo-course/2");
    const field = exerciseOf("2.3").querySelector("textarea")!;
    field.focus();
    const put = vi.spyOn(store, "putDraft");
    const attempt = newAttempt({
      id: "00000000-0000-4000-8000-000000000001",
      at: "2026-01-01T10:00:00.000Z",
      pack: { id: "demo-course", version: demoPacks[0]!.version },
      exercise: "2.3",
      action: "check",
      answers: { text: "Omar runs" },
      results: { text: "bad" },
      complete: false,
    });
    await store.appendTextAttempt(attempt, "Omar runs");
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(exerciseOf("2.3").querySelector(".text-diff")).not.toBeNull());
    expect(field.value).toBe("Omar runs");
    expect(await store.getDraft("demo-course", "2.3")).toBeUndefined();
    expect(put).not.toHaveBeenCalled();
    app.unmount();
    await flushPromises();
    expect(put).not.toHaveBeenCalled();
    expect(await store.getDraft("demo-course", "2.3")).toBeUndefined();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    expect(exerciseOf("2.3").querySelector(".text-diff")).not.toBeNull();
  });

  it("@req PLAY-006 keeps a different focused draft when another tab checks", async () => {
    const store = await getStore();
    await store.putDraft({
      pack: "demo-course",
      exercise: "2.3",
      answers: { text: "Omar lives" },
    });
    const { app } = await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector("textarea")!;
    field.focus();
    const attempt = newAttempt({
      id: "00000000-0000-4000-8000-000000000001",
      at: "2026-01-01T10:00:00.000Z",
      pack: { id: "demo-course", version: "1.0.0" },
      exercise: "2.3",
      action: "check",
      answers: { text: "Omar runs" },
      results: { text: "ok" },
      complete: true,
    });
    await store.appendTextAttempt(attempt, "Omar runs");
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(statusOf(exercise)).toContain("Сделано"));
    expect(field.value).toBe("Omar lives");
    expect(exercise.querySelector(".text-diff")).toBeNull();
    expect((await store.getDraft("demo-course", "2.3"))?.answers.text).toBe("Omar lives");
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    expect(exerciseOf("2.3").querySelector("textarea")!.value).toBe("Omar lives");
    expect(exerciseOf("2.3").querySelector(".text-diff")).toBeNull();
  });

  it("@req PLAY-006 restores the latest text check when the clock moves backwards", async () => {
    vi.spyOn(clock, "now")
      .mockReturnValueOnce("2030-01-01T00:00:00.000Z")
      .mockReturnValueOnce("2020-01-01T00:00:00.000Z");
    const { app } = await mountStudy("/study/demo-course/2");
    const exercise = exerciseOf("2.3");
    const field = exercise.querySelector("textarea")!;
    const store = await getStore();
    await type(field, "Omar runs");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(() => expect(exercise.querySelector(".text-diff")).not.toBeNull());
    await type(field, "Omar lives");
    await click(buttonNamed("Проверить", exercise));
    await vi.waitFor(async () => {
      const attempts = await store.getAttempts("demo-course", "2.3");
      expect(attempts.map(({ at }) => at)).toEqual([
        "2030-01-01T00:00:00.000Z",
        "2030-01-01T00:00:00.001Z",
      ]);
      expect(exercise.querySelector(".text-diff")).not.toBeNull();
    });
    expect(await store.getDraft("demo-course", "2.3")).toBeUndefined();
    app.unmount();
    document.body.innerHTML = "";
    await mountStudy("/study/demo-course/2");
    const reopened = exerciseOf("2.3");
    expect(reopened.querySelector("textarea")!.value).toBe("Omar lives");
    expect(reopened.querySelector(".text-diff")).not.toBeNull();
  });

  it("@req DATA-012 an attempt made in another tab is shown when the window gains the focus", async () => {
    await mountStudy(drills);
    const exercise = exerciseOf("1.2");
    expect(statusOf(exercise)).toContain("Не начато");

    await markDoneElsewhere("demo-drills", "1.2");
    window.dispatchEvent(new Event("focus"));

    await vi.waitFor(() => expect(statusOf(exercise)).toContain("Сделано"));
  });

  it("@req DATA-012 the answer being typed is not replaced by what another tab wrote", async () => {
    await mountStudy(drills);
    const exercise = exerciseOf("1.1");
    const field = fieldOf(exercise, "1");
    await type(field, "Are you rea");
    // The draft is stored first: an answer not stored is never read over.
    field.dispatchEvent(new FocusEvent("blur"));
    await vi.waitFor(async () =>
      expect(await (await getStore()).getDraft("demo-drills", "1.1")).toBeDefined(),
    );
    field.focus();
    await markDoneElsewhere("demo-drills", "1.1");

    window.dispatchEvent(new Event("focus"));

    await vi.waitFor(() => expect(statusOf(exercise)).toContain("Сделано"));
    expect(field.value).toBe("Are you rea");
  });
});
