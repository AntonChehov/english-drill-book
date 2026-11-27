// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { getStore } from "../storage";
import { clearSiteData, freshStorage, lastOpenRequest } from "./study.fixture";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("@req DATA-004 clearing test storage waits for an opening upgrade to finish", async () => {
  await freshStorage();
  const opening = getStore();
  const request = lastOpenRequest();
  let clearing: Promise<void> | undefined;
  request.addEventListener("upgradeneeded", () => {
    clearing = clearSiteData();
  });

  await expect(opening).resolves.toBeDefined();
  expect(clearing).toBeDefined();
  await clearing;
  await expect(getStore()).resolves.toBeDefined();
});
