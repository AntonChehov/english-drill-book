// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packOf } from "../../storage/db/db.fixture";
import { useLibrary } from "../library/library";
import { getStore } from "../storage";
import {
  buttonNamed,
  buttonsNamed,
  click,
  demoChecked,
  demoPacks,
  freshStorage,
  mountApp,
  resetApp,
  seededStore,
  stubObservers,
  stubScreen,
} from "../testing/study.fixture";

vi.mock("../demo/add-demo", () => ({ addDemo: async () => demoPacks }));

beforeEach(async () => {
  resetApp();
  await freshStorage();
  stubObservers();
  stubScreen(false);
  vi.stubGlobal("showOpenFilePicker", vi.fn());
});
afterEach(() => {
  resetApp();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("@req BOOK-001 lists saved-only and missing editions and updates installed states", async () => {
  const store = await seededStore([]);
  await store.putOwnBook({
    edition: "english-4",
    documents: { book: { kind: "file", name: "saved.pdf" } as FileSystemFileHandle },
  });
  await mountApp("/library");
  await demoChecked();
  const library = useLibrary();
  await library.add([packOf("essential-4")]);
  library.unreadable = [{ id: "golitsynsky-9", title: "broken" }];
  await vi.waitFor(() => expect(document.body.textContent).toContain("Требует внимания"));
  expect(document.body.textContent).toContain("Добавлена");
  expect(buttonsNamed("Добавить English Grammar in Use (4-е издание)")).toHaveLength(1);
  expect(buttonsNamed("Добавить Грамматика. Сборник упражнений (9-е издание)")).toHaveLength(0);
  expect(document.body.textContent).toContain("Грамматика. Сборник упражнений (9-е издание)");
  expect(document.body.textContent).toContain("Raymond Murphy");
  await store.putPacks([packOf("english-4")]);
  await library.refresh();
  await vi.waitFor(() =>
    expect(buttonsNamed("Добавить English Grammar in Use (4-е издание)")).toHaveLength(0),
  );
});

it("@req BOOK-001 retains catalogue controls during refresh and reports failure", async () => {
  await mountApp("/library");
  await demoChecked();
  const library = useLibrary();
  const button = buttonNamed("Добавить English Grammar in Use (4-е издание)");
  button.focus();
  await library.refresh();
  expect(document.activeElement).toBe(button);
  expect(button.isConnected).toBe(true);
  library.status = "failed";
  await vi.waitFor(() => expect(document.body.textContent).toContain("Не удалось прочитать книги"));
  expect(button.isConnected).toBe(true);
});

it("@req BOOK-001 @req BOOK-002 disables catalogue actions while a read is unavailable", async () => {
  await mountApp("/library");
  await demoChecked();
  const library = useLibrary();
  const own = buttonNamed("Добавить English Grammar in Use (4-е издание)");
  const demo = buttonNamed("Попробовать демо");
  const addDemo = vi.spyOn(library, "addDemo");
  own.focus();
  for (const status of ["loading", "failed"] as const) {
    library.status = status;
    await vi.waitFor(() => expect(own.getAttribute("aria-disabled")).toBe("true"));
    expect(demo.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(own);
    await click(own);
    await click(demo);
    expect(document.querySelector("#own-edition")).toBeNull();
    expect(addDemo).not.toHaveBeenCalled();
  }
  library.status = "ready";
  await vi.waitFor(() => expect(own.hasAttribute("aria-disabled")).toBe(false));
  expect(demo.hasAttribute("aria-disabled")).toBe(false);
  await click(own);
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
});

it("@req BOOK-001 @req PROD-002 keeps added demo books alongside own books", async () => {
  await seededStore([...demoPacks, packOf("english-4")]);
  await mountApp("/library");
  await demoChecked();
  await vi.waitFor(() =>
    expect(document.body.textContent).toContain("Everyday Grammar: A Demo Course"),
  );
  expect(document.body.textContent).toContain("Everyday Grammar: Demo Drills");
  expect(document.body.textContent).toContain("English Grammar in Use (4-е издание)");
  const add = buttonNamed("Добавить Essential Grammar in Use (4-е издание)");
  const study = document.querySelector('a[href^="/study/"]')!;
  expect(add.compareDocumentPosition(study) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(buttonsNamed("Убрать демо")).toHaveLength(1);
  expect(buttonsNamed("Попробовать демо")).toHaveLength(0);
});

it("@req BOOK-001 restores focus when a focused catalogue entry disappears", async () => {
  await mountApp("/library");
  await demoChecked();
  buttonNamed("Добавить English Grammar in Use (4-е издание)").focus();
  await useLibrary().add([packOf("english-4")]);
  await vi.waitFor(() => expect(document.activeElement).toBe(document.querySelector("h1")));
});

it("@req PROD-002 moves focus after adding and removing the demo", async () => {
  await mountApp("/library");
  await demoChecked();
  const add = buttonNamed("Попробовать демо");
  add.focus();
  await click(add);
  await vi.waitFor(() =>
    expect(document.activeElement).toBe(document.querySelector("#demo-heading")),
  );
  await vi.waitFor(() =>
    expect(buttonNamed("Убрать демо").hasAttribute("aria-disabled")).toBe(false),
  );
  await click(buttonNamed("Убрать демо"));
  const confirm = buttonNamed("Да, убрать");
  confirm.focus();
  await click(confirm);
  await vi.waitFor(() => expect(document.activeElement).toBe(buttonNamed("Попробовать демо")));
});

it("@req PROD-002 waits for installation identities before allowing demo removal", async () => {
  await mountApp("/library");
  await demoChecked();
  const store = await getStore();
  const read = store.getLibrarySnapshot.bind(store);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const delayed = vi.spyOn(store, "getLibrarySnapshot").mockImplementationOnce(async () => {
    await gate;
    return read();
  });
  const add = buttonNamed("Попробовать демо");
  add.focus();
  await click(add);
  await vi.waitFor(() => expect(delayed).toHaveBeenCalled());
  const remove = buttonNamed("Убрать демо");
  remove.focus();
  expect(remove.getAttribute("aria-disabled")).toBe("true");
  await click(remove);
  expect(buttonsNamed("Да, убрать")).toHaveLength(0);
  expect(document.activeElement).toBe(remove);
  release();
  await vi.waitFor(() => expect(remove.hasAttribute("aria-disabled")).toBe(false));
  await click(remove);
  const confirm = buttonNamed("Да, убрать");
  confirm.focus();
  await click(confirm);
  await vi.waitFor(() => expect(buttonsNamed("Попробовать демо")).toHaveLength(1));
  expect(document.activeElement).toBe(buttonNamed("Попробовать демо"));
});

it.each([false, true])(
  "@req PROD-002 keeps removal focus on failure without stealing moved focus: %s",
  async (moved) => {
    await seededStore();
    await mountApp("/library");
    await demoChecked();
    const library = useLibrary();
    let reject!: (error: Error) => void;
    const pending = new Promise<boolean>((_resolve, fail) => (reject = fail));
    const removal = vi.spyOn(library, "removeDemo").mockReturnValueOnce(pending);
    await click(buttonNamed("Убрать демо"));
    const confirm = buttonNamed("Да, убрать");
    const cancel = buttonNamed("Отмена");
    confirm.focus();
    await click(confirm);
    expect(confirm.disabled).toBe(false);
    expect(confirm.getAttribute("aria-disabled")).toBe("true");
    expect(cancel.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(confirm);
    await click(confirm);
    await click(cancel);
    expect(removal).toHaveBeenCalledTimes(1);
    const elsewhere = document.querySelector<HTMLAnchorElement>("a[href='/']")!;
    if (moved) elsewhere.focus();
    reject(new Error("storage failed"));
    await vi.waitFor(() => expect(document.body.textContent).toContain("Демо не удалось убрать"));
    expect(confirm.hasAttribute("aria-disabled")).toBe(false);
    expect(document.activeElement).toBe(moved ? elsewhere : confirm);
    confirm.focus();
    await click(confirm);
    await vi.waitFor(() => expect(buttonsNamed("Попробовать демо")).toHaveLength(1));
  },
);

it("@req BOOK-001 retains the form invoker through a refresh", async () => {
  await mountApp("/library");
  await demoChecked();
  const add = buttonNamed("Добавить English Grammar in Use (4-е издание)");
  add.focus();
  await click(add);
  await vi.waitFor(() => expect(document.querySelector("#own-edition")).not.toBeNull());
  await useLibrary().refresh();
  await click(buttonNamed("Закрыть"));
  expect(document.activeElement).toBe(add);
});

it("@req PROD-002 does not steal focus while demo installation finishes", async () => {
  await mountApp("/library");
  await demoChecked();
  const library = useLibrary();
  const addDemo = library.addDemo;
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => (finish = resolve));
  vi.spyOn(library, "addDemo").mockImplementation(async () => {
    await gate;
    return addDemo();
  });
  const add = buttonNamed("Попробовать демо");
  add.focus();
  await click(add);
  const elsewhere = document.querySelector<HTMLAnchorElement>("a[href='/']")!;
  elsewhere.focus();
  finish();
  await vi.waitFor(() => expect(buttonsNamed("Убрать демо")).toHaveLength(1));
  expect(document.activeElement).toBe(elsewhere);
});

it("@req PROD-002 returns focus to Library when removal leaves no demo offer", async () => {
  await seededStore([...demoPacks, packOf("english-4")]);
  await mountApp("/library");
  await demoChecked();
  await click(buttonNamed("Убрать демо"));
  const confirm = buttonNamed("Да, убрать");
  confirm.focus();
  await click(confirm);
  await vi.waitFor(() => expect(document.activeElement).toBe(document.querySelector("h1")));
  expect(buttonsNamed("Попробовать демо")).toHaveLength(0);
});

it("@req BOOK-014 @req PROD-002 offers the demo only without own books on unsupported browsers", async () => {
  vi.stubGlobal("showOpenFilePicker", undefined);
  await mountApp("/library");
  await demoChecked();
  expect(buttonsNamed("Попробовать демо")).toHaveLength(1);
  expect(document.body.textContent).toContain("не может сохранить доступ к файлам");
  expect(document.body.textContent).toContain("Chrome или Edge");
  expect(document.body.textContent).not.toContain("Essential Grammar in Use");
  expect(document.querySelectorAll('[aria-label^="Добавить "]')).toHaveLength(0);
  await useLibrary().add([packOf("essential-4")]);
  await vi.waitFor(() => expect(buttonsNamed("Попробовать демо")).toHaveLength(0));
  expect(document.body.textContent).toContain("Добавлена");
});
