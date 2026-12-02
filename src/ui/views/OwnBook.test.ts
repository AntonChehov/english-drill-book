// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StorageError } from "../../storage/db/errors";
import { getStore } from "../storage";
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

const openFile = vi.fn<() => Promise<FileSystemFileHandle[]>>();
const file = (name: string) => ({ kind: "file", name }) as FileSystemFileHandle;

beforeEach(async () => {
  resetApp();
  await freshStorage();
  stubObservers();
  stubScreen(false);
  openFile.mockReset();
  vi.stubGlobal("showOpenFilePicker", openFile);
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
