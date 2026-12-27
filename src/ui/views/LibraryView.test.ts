// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packOf } from "../../storage/db/db.fixture";
import { useLibrary } from "../library/library";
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
  await click(buttonNamed("Убрать демо"));
  const confirm = buttonNamed("Да, убрать");
  confirm.focus();
  await click(confirm);
  await vi.waitFor(() => expect(document.activeElement).toBe(buttonNamed("Попробовать демо")));
});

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
