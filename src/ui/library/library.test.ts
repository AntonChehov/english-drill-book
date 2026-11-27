// @vitest-environment happy-dom
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStore } from "../storage";
import { demoPacks, freshStorage } from "../testing/study.fixture";
import { useLibrary } from "./library";

beforeEach(async () => {
  await freshStorage();
  setActivePinia(createPinia());
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("library", () => {
  it("@req PACK-004 concurrent loads share a read", async () => {
    const store = await getStore();
    await store.putPacks(demoPacks);
    const getPacks = vi.spyOn(store, "getLibrarySnapshot");
    const library = useLibrary();
    await Promise.all([library.load(), library.load()]);
    expect(getPacks).toHaveBeenCalledOnce();
    expect(library.demoBooks).toHaveLength(2);
    expect(library.program).toBeDefined();
  });
  it("@req PROD-011 reports read failure and can retry", async () => {
    const store = await getStore();
    vi.spyOn(store, "getLibrarySnapshot").mockRejectedValueOnce(new Error("disk"));
    const library = useLibrary();
    await library.load();
    expect(library.status).toBe("failed");
    expect(library.readFailure).toEqual(new Error("disk"));
    await library.load();
    expect(library.status).toBe("ready");
    expect(library.readFailure).toBeUndefined();
  });
});
