// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StorageError } from "../../storage/db/errors";
import { attemptOf, packOf, stubFileIdentity } from "../../storage/db/db.fixture";
import { verifyOwn } from "../../storage/pdf/verify-own";
import { getStore } from "../storage";
import * as storage from "../storage";
import { useLibrary } from "../library/library";
import {
  buttonNamed,
  buttonsNamed,
  click,
  demoChecked,
  freshStorage,
  mountApp,
  resetApp,
  seededStore,
  stubObservers,
  stubScreen,
} from "../testing/study.fixture";

vi.mock("../../storage/pdf/verify-own", () => ({
  verifyOwn: vi.fn<() => Promise<undefined>>().mockResolvedValue(undefined),
}));
const readOwnPack = vi.hoisted(() => vi.fn<() => Promise<unknown>>());
vi.mock("../own/add-own", () => ({
  readOwnPack,
  OwnPackError: class extends Error {},
}));

const openFile = vi.fn<() => Promise<FileSystemFileHandle[]>>();
const file = (name: string) => ({ kind: "file", name }) as FileSystemFileHandle;

beforeEach(async () => {
  resetApp();
  await freshStorage();
  stubObservers();
  stubScreen(false);
  openFile.mockReset();
  vi.stubGlobal("showOpenFilePicker", openFile);
  stubFileIdentity();
});
afterEach(() => {
  resetApp();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
async function today() {
  await mountApp("/");
  await demoChecked();
}
async function form() {
  await click(buttonNamed("Добавить свою книгу"));
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
}
function changeEdition(value: string) {
  const select = document.querySelector<HTMLSelectElement>("#own-edition")!;
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

it("@req PROD-002 @req PACK-005 the form keeps complete selection, rejects a partial one and restores after reopening", async () => {
  await today();
  expect(buttonsNamed("Попробовать демо")).toHaveLength(1);
  await form();
  openFile.mockResolvedValueOnce([file("book.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("Выбор сохранён"));
  changeEdition("golitsynsky-9");
  await vi.waitFor(() => expect(buttonsNamed("Выбрать PDF упражнений")).toHaveLength(1));
  openFile.mockResolvedValueOnce([file("practice.pdf")]);
  await click(buttonNamed("Выбрать PDF упражнений"));
  await click(buttonNamed("Сохранить выбор"));
  expect(document.body.textContent).toContain("Выберите PDF ключей");
  expect((await (await getStore()).getOwnBook())?.edition).toBe("essential-4");
  await click(buttonNamed("Закрыть"));
  expect(document.activeElement).toBe(buttonNamed("Добавить свою книгу"));
  await form();
  expect(document.body.textContent).toContain("book.pdf");
  await click(buttonNamed("Удалить выбор"));
  await vi.waitFor(async () => expect(await (await getStore()).getOwnBook()).toBeUndefined());
  await click(buttonNamed("Закрыть"));
  await form();
  expect(document.body.textContent).not.toContain("book.pdf");
});

it("@req PACK-006 rejects an incompatible replacement without losing the saved choice and allows retry", async () => {
  const store = await seededStore();
  await store.putOwnBook({ edition: "essential-4", documents: { book: file("saved.pdf") } });
  await today();
  await form();
  openFile.mockResolvedValueOnce([file("new.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  vi.mocked(verifyOwn).mockRejectedValueOnce({ details: "не найден раздел 1" });
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Файл не соответствует выбранному изданию"),
  );
  expect((await store.getOwnBook())?.documents.book?.name).toBe("saved.pdf");
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("Выбор сохранён"));
  expect((await store.getOwnBook())?.documents.book?.name).toBe("new.pdf");
});

it.each(["essential-4", "english-4"] as const)(
  "@req PACK-005 %s offers import after reopening the saved selection",
  async (edition) => {
    await today();
    await form();
    changeEdition(edition);
    openFile.mockResolvedValueOnce([file("book.pdf")]);
    await click(buttonNamed("Выбрать PDF книги"));
    await click(buttonNamed("Сохранить выбор"));
    await vi.waitFor(() => expect(document.body.textContent).toContain("Выбор сохранён"));
    resetApp();
    await today();
    await form();
    expect(document.body.textContent).toContain("book.pdf");
    expect(buttonsNamed("Прочитать и добавить")).toHaveLength(1);
  },
);

it("@req PROD-002 @req PACK-005 filters installed and unreadable editions and restores a removed edition", async () => {
  const store = await seededStore([packOf("essential-4")]);
  await store.putOwnBook({ edition: "essential-4", documents: { book: file("saved.pdf") } });
  await mountApp("/library");
  await demoChecked();
  await click(buttonNamed("Добавить свою книгу"));
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
  const select = document.querySelector<HTMLSelectElement>("#own-edition")!;
  expect(select.value).toBe("english-4");
  expect(document.body.textContent).not.toContain("saved.pdf");
  expect(select.querySelector('option[value="essential-4"]')).toBeNull();

  useLibrary().unreadable = [{ id: "golitsynsky-9", title: "unreadable" }];
  await vi.waitFor(() => expect(select.querySelector('option[value="golitsynsky-9"]')).toBeNull());
  await store.removePacks(["essential-4"]);
  await useLibrary().refresh();
  await vi.waitFor(() =>
    expect(select.querySelector('option[value="essential-4"]')).not.toBeNull(),
  );
});

it("@req PACK-005 says when all editions are installed", async () => {
  await seededStore(["essential-4", "english-4", "golitsynsky-9"].map((id) => packOf(id)));
  await mountApp("/library");
  await demoChecked();
  expect(document.body.textContent).toContain("Все поддерживаемые книги добавлены");
  expect(buttonsNamed("Добавить свою книгу")).toHaveLength(0);
});

it("@req PACK-005 returns focus to the heading if a focused form disappears", async () => {
  await mountApp("/library");
  await demoChecked();
  await click(buttonNamed("Добавить свою книгу"));
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
  buttonNamed("Выбрать PDF книги").focus();
  useLibrary().unreadable = ["essential-4", "english-4", "golitsynsky-9"].map((id) => ({
    id,
    title: id,
  }));
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(document.querySelector("#own-books-heading")),
  );
});

it("@req PACK-005 returns focus to the selector if an unavailable edition removes the focused file control", async () => {
  await mountApp("/library");
  await demoChecked();
  await click(buttonNamed("Добавить свою книгу"));
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
  changeEdition("golitsynsky-9");
  await vi.waitFor(() => expect(buttonsNamed("Выбрать PDF ключей")).toHaveLength(1));
  buttonNamed("Выбрать PDF ключей").focus();
  useLibrary().unreadable = [{ id: "golitsynsky-9", title: "unreadable" }];
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(document.querySelector("#own-edition")),
  );
});

it.each([false, true])(
  "@req PACK-005 keeps focus sensible if the last edition is installed during save (moved: %s)",
  async (moved) => {
    const store = await seededStore([packOf("english-4"), packOf("golitsynsky-9")]);
    await mountApp("/library");
    await demoChecked();
    await form();
    openFile.mockResolvedValueOnce([file("book.pdf")]);
    await click(buttonNamed("Выбрать PDF книги"));
    let finish!: (result: undefined) => void;
    vi.mocked(verifyOwn).mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const save = buttonNamed("Сохранить выбор");
    save.focus();
    save.click();
    await vi.waitFor(() => expect(verifyOwn).toHaveBeenCalled());
    const navigation = [...document.querySelectorAll("a")].find((a) => a.textContent === "Темы")!;
    if (moved) navigation.focus();
    await store.putPacks([packOf("essential-4")]);
    await useLibrary().refresh();
    await vi.waitFor(() => expect(document.querySelector("#own-edition")).toBeNull());
    expect(document.activeElement).toBe(
      moved ? navigation : document.querySelector("#own-books-heading"),
    );
    finish(undefined);
    await Promise.resolve();
    await Promise.resolve();
    expect(document.activeElement).toBe(
      moved ? navigation : document.querySelector("#own-books-heading"),
    );
    expect(await store.getOwnBook()).toBeUndefined();
  },
);

it.each(["replace", "remove"] as const)(
  "@req PACK-006 rejects an import if another tab changes the saved choice (%s)",
  async (change) => {
    const store = await seededStore();
    const selected = { edition: "essential-4" as const, documents: { book: file("first.pdf") } };
    await store.putOwnBook(selected);
    let finish!: (pack: unknown) => void;
    readOwnPack.mockClear();
    readOwnPack.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await today();
    await form();
    await click(buttonNamed("Прочитать и добавить"));
    await vi.waitFor(() => expect(readOwnPack).toHaveBeenCalled());
    if (change === "replace")
      await store.putOwnBook({ ...selected, documents: { book: file("second.pdf") } });
    else await store.clearOwnBook();
    finish({ ...packOf("essential-4"), license: "MIT" });
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Сохранённый выбор изменился"),
    );
    expect(await store.getPacks()).not.toContainEqual(
      expect.objectContaining({ id: "essential-4" }),
    );
    expect((await store.getOwnBook())?.documents.book?.name).toBe(
      change === "replace" ? "second.pdf" : undefined,
    );
  },
);

it.each(["essential-4", "english-4"] as const)(
  "@req PACK-001 @req PACK-005 @req PACK-006 %s retries a refused import and hides an installed edition",
  async (edition) => {
    const store = await seededStore();
    const pack = { ...packOf(edition), license: "MIT" };
    readOwnPack.mockResolvedValue(pack);
    await today();
    await form();
    changeEdition(edition);
    openFile.mockResolvedValueOnce([file("book.pdf")]);
    await click(buttonNamed("Выбрать PDF книги"));
    await click(buttonNamed("Сохранить выбор"));
    await vi.waitFor(() => expect(buttonsNamed("Прочитать и добавить")).toHaveLength(1));
    const put = vi.spyOn(store, "putOwnPack").mockRejectedValueOnce(new StorageError("quota"));
    await click(buttonNamed("Прочитать и добавить"));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Не удалось добавить книгу"),
    );
    expect(await store.getPacks()).not.toContainEqual(pack);
    expect((await store.getOwnBook())?.edition).toBe(edition);
    buttonNamed("Прочитать и добавить").focus();
    await click(buttonNamed("Прочитать и добавить"));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("Книга добавлена в библиотеку"),
    );
    expect(document.activeElement).toBe(document.querySelector("#own-edition"));
    const attempt = attemptOf(1, { "1": "ok" }, edition);
    await store.appendAttempt(attempt);
    expect(put).toHaveBeenCalledTimes(2);
    expect(document.querySelector<HTMLSelectElement>("#own-edition")?.value).not.toBe(edition);
    expect(document.querySelector(`#own-edition option[value="${edition}"]`)).toBeNull();
    expect(
      (await store.getPacks()).filter((item) => JSON.stringify(item) === JSON.stringify(pack)),
    ).toHaveLength(1);
    expect(await store.getPackDocuments(edition)).toEqual({ book: file("book.pdf") });
    expect(await store.getAttempts(edition, "1.1")).toEqual([attempt]);
    resetApp();
    await mountApp("/library?add=1");
    await demoChecked();
    await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
    expect(document.querySelector(`#own-edition option[value="${edition}"]`)).toBeNull();
    expect(
      (await store.getPacks()).filter((item) => (item as { id: string }).id === edition),
    ).toHaveLength(1);
    expect(await store.getAttempts(edition, "1.1")).toEqual([attempt]);
  },
);

it("@req PROD-002 @req PROD-011 @req DATA-004 @req PACK-005 offers the form beside demo and retries a refused write", async () => {
  const store = await seededStore();
  const put = vi.spyOn(store, "putOwnBook").mockRejectedValueOnce(new StorageError("quota"));
  await today();
  await form();
  openFile.mockResolvedValueOnce([file("book.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() =>
    expect(document.querySelector('[role="alert"]')?.textContent).toContain("Не удалось сохранить"),
  );
  expect(await store.getOwnBook()).toBeUndefined();
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("Выбор сохранён"));
  expect(put).toHaveBeenCalledTimes(2);
  expect(await store.getPacks()).toHaveLength(2);
});

it("@req PACK-006 ignores a picker that finishes after a save starts", async () => {
  const store = await seededStore();
  await today();
  await form();
  openFile.mockResolvedValueOnce([file("book.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  let finish!: (handles: FileSystemFileHandle[]) => void;
  openFile.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  buttonNamed("Выбрать PDF книги").click();
  await click(buttonNamed("Сохранить выбор"));
  finish([file("late.pdf")]);
  await vi.waitFor(() => expect(document.body.textContent).toContain("Выбор сохранён"));
  expect((await store.getOwnBook())?.documents.book?.name).toBe("book.pdf");
  expect(document.body.textContent).not.toContain("late.pdf");
});

it("@req PACK-006 does not save after the form unmounts during verification", async () => {
  const store = await seededStore();
  const put = vi.spyOn(store, "putOwnBook");
  let finish!: (result: undefined) => void;
  vi.mocked(verifyOwn).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await today();
  await form();
  openFile.mockResolvedValueOnce([file("book.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  const get = vi.spyOn(storage, "getStore");
  buttonNamed("Сохранить выбор").click();
  await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
  resetApp();
  finish(undefined);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(get).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
  expect(await store.getOwnBook()).toBeUndefined();
});

it("@req BOOK-002 @req PACK-005 an explicit edition overrides a saved choice and closing preserves it", async () => {
  const store = await seededStore();
  const selection = { edition: "essential-4" as const, documents: { book: file("saved.pdf") } };
  await store.putOwnBook(selection);
  await mountApp("/library");
  await demoChecked();
  const trigger = buttonNamed("Добавить English Grammar in Use (4-е издание)");
  trigger.focus();
  await click(trigger);
  await vi.waitFor(() =>
    expect(document.querySelector<HTMLSelectElement>("#own-edition")?.value).toBe("english-4"),
  );
  expect(document.activeElement).toBe(document.querySelector("#own-edition"));
  expect(document.body.textContent).not.toContain("saved.pdf");
  expect(buttonsNamed("Прочитать и добавить")).toHaveLength(0);
  await click(buttonNamed("Закрыть"));
  expect(document.activeElement).toBe(trigger);
  expect(await store.getOwnBook()).toEqual(selection);

  await click(buttonNamed("Добавить Essential Grammar in Use (4-е издание)"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("saved.pdf"));
  expect(buttonsNamed("Прочитать и добавить")).toHaveLength(1);
});

it("@req BOOK-002 @req PACK-005 reopening the current edition keeps unsaved files and focuses the form", async () => {
  const store = await seededStore();
  await mountApp("/library");
  await demoChecked();
  const trigger = buttonNamed(/Добавить .*9-е издание/);
  await click(trigger);
  await vi.waitFor(() =>
    expect(document.querySelector<HTMLSelectElement>("#own-edition")?.value).toBe("golitsynsky-9"),
  );
  openFile.mockResolvedValueOnce([file("exercises.pdf")]);
  await click(buttonNamed("Выбрать PDF упражнений"));
  trigger.focus();
  await click(trigger);
  expect(document.activeElement).toBe(document.querySelector("#own-edition"));
  expect(document.body.textContent).toContain("exercises.pdf");

  openFile.mockResolvedValueOnce([file("keys.pdf")]);
  await click(buttonNamed("Выбрать PDF ключей"));
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(async () =>
    expect(await store.getOwnBook()).toEqual({
      edition: "golitsynsky-9",
      documents: { exercises: file("exercises.pdf"), keys: file("keys.pdf") },
    }),
  );
});

it("@req BOOK-002 @req PACK-005 ignores late and cancelled pickers after an edition change", async () => {
  await today();
  await form();
  let resolve!: (handles: FileSystemFileHandle[]) => void;
  openFile.mockReturnValueOnce(
    new Promise((finish) => {
      resolve = finish;
    }),
  );
  buttonNamed("Выбрать PDF книги").click();
  changeEdition("golitsynsky-9");
  await vi.waitFor(() => expect(buttonsNamed("Выбрать PDF упражнений")).toHaveLength(1));
  resolve([file("late.pdf")]);
  openFile.mockRejectedValueOnce(new DOMException("Cancelled", "AbortError"));
  await click(buttonNamed("Выбрать PDF упражнений"));
  expect(document.body.textContent).not.toContain("late.pdf");
  expect(document.body.textContent).not.toContain("Не удалось выбрать файл");
  await click(buttonNamed("Сохранить выбор"));
  expect(document.body.textContent).toContain("Выберите PDF упражнений");
  expect(document.body.textContent).toContain("Выберите PDF ключей");
});

it("@req BOOK-002 @req PACK-005 discards a picker result when another tab adds the selected edition", async () => {
  const store = await seededStore();
  await today();
  await form();
  let resolve!: (handles: FileSystemFileHandle[]) => void;
  openFile.mockReturnValueOnce(
    new Promise((finish) => {
      resolve = finish;
    }),
  );
  buttonNamed("Выбрать PDF книги").click();
  await store.putPacks([packOf("essential-4")]);
  await useLibrary().refresh();
  await vi.waitFor(() =>
    expect(document.querySelector<HTMLSelectElement>("#own-edition")?.value).toBe("english-4"),
  );
  resolve([file("late.pdf")]);
  await click(buttonNamed("Сохранить выбор"));
  expect(document.body.textContent).not.toContain("late.pdf");
  expect(await store.getOwnBook()).toBeUndefined();
});

it("@req BOOK-002 @req BOOK-001 stores both Golitsynsky file roles and preserves progress on failed import", async () => {
  const store = await seededStore();
  const attempt = attemptOf(1, { "1": "ok" }, "demo-course");
  await store.appendAttempt(attempt);
  readOwnPack.mockResolvedValue({ ...packOf("golitsynsky-9"), license: "MIT" });
  await today();
  await form();
  changeEdition("golitsynsky-9");
  await vi.waitFor(() => expect(buttonsNamed("Выбрать PDF упражнений")).toHaveLength(1));
  openFile.mockResolvedValueOnce([file("exercises.pdf")]).mockResolvedValueOnce([file("keys.pdf")]);
  await click(buttonNamed("Выбрать PDF упражнений"));
  await click(buttonNamed("Выбрать PDF ключей"));
  await click(buttonNamed("Сохранить выбор"));
  await vi.waitFor(() => expect(buttonsNamed("Прочитать и добавить")).toHaveLength(1));
  vi.spyOn(store, "putOwnPack").mockRejectedValueOnce(new StorageError("quota"));
  await click(buttonNamed("Прочитать и добавить"));
  await vi.waitFor(() => expect(document.body.textContent).toContain("Не удалось добавить книгу"));
  expect(await store.getAttempts("demo-course", "1.1")).toEqual([attempt]);
  expect((await store.getOwnBook())?.documents).toEqual({
    exercises: file("exercises.pdf"),
    keys: file("keys.pdf"),
  });
  await click(buttonNamed("Прочитать и добавить"));
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Книга добавлена в библиотеку"),
  );
  expect(await store.getPackDocuments("golitsynsky-9")).toEqual({
    exercises: file("exercises.pdf"),
    keys: file("keys.pdf"),
  });
  expect(await store.getAttempts("demo-course", "1.1")).toEqual([attempt]);
});

it("@req PACK-006 does not save after the form unmounts while storage opens", async () => {
  const store = await seededStore();
  const put = vi.spyOn(store, "putOwnBook");
  await today();
  await form();
  openFile.mockResolvedValueOnce([file("book.pdf")]);
  await click(buttonNamed("Выбрать PDF книги"));
  let finish!: (value: typeof store) => void;
  const get = vi.spyOn(storage, "getStore").mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  buttonNamed("Сохранить выбор").click();
  await vi.waitFor(() => expect(get).toHaveBeenCalled());
  resetApp();
  finish(store);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(put).not.toHaveBeenCalled();
  expect(await store.getOwnBook()).toBeUndefined();
});
