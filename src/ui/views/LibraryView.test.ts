// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { packOf } from "../../storage/db/db.fixture";
import { useLibrary } from "../library/library";
import {
  buttonsNamed,
  demoChecked,
  demoPacks,
  freshStorage,
  mountApp,
  resetApp,
  seededStore,
  stubObservers,
  stubScreen,
} from "../testing/study.fixture";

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
  expect(buttonsNamed("Добавить Голицынский (9-е издание)")).toHaveLength(0);
  expect(document.body.textContent).toContain("Raymond Murphy");
  await store.putPacks([packOf("english-4")]);
  await library.refresh();
  await vi.waitFor(() =>
    expect(buttonsNamed("Добавить English Grammar in Use (4-е издание)")).toHaveLength(0),
  );
});

it("@req BOOK-001 distinguishes loading and failure from an empty catalogue", async () => {
  await mountApp("/library");
  await demoChecked();
  const library = useLibrary();
  library.status = "loading";
  await vi.waitFor(() => expect(document.body.textContent).toContain("Загружаем библиотеку"));
  expect(document.querySelector('[aria-label^="Добавить "]')).toBeNull();
  library.status = "failed";
  await vi.waitFor(() => expect(document.body.textContent).toContain("Не удалось прочитать книги"));
  expect(document.body.textContent).not.toContain("Не добавлена");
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
  expect(buttonsNamed("Убрать демо")).toHaveLength(1);
  expect(buttonsNamed("Попробовать демо")).toHaveLength(0);
});

it("@req BOOK-014 @req PROD-002 offers the demo only without own books on unsupported browsers", async () => {
  vi.stubGlobal("showOpenFilePicker", undefined);
  await mountApp("/library");
  await demoChecked();
  expect(buttonsNamed("Попробовать демо")).toHaveLength(1);
  expect(document.body.textContent).toContain("Chrome или Edge");
  expect(document.querySelectorAll('[aria-label^="Добавить "]')).toHaveLength(0);
  await useLibrary().add([packOf("essential-4")]);
  await vi.waitFor(() => expect(buttonsNamed("Попробовать демо")).toHaveLength(0));
  expect(document.body.textContent).toContain("Добавлена");
});
