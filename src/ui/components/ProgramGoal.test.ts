// @vitest-environment happy-dom
import { createApp, h } from "vue";
import { expect, it } from "vitest";
import ProgramGoal from "./ProgramGoal.vue";

it("@req PROG-006 shows exact bar widths and does not round up to a threshold", () => {
  const root = document.createElement("div");
  const app = createApp({
    render: () =>
      h(ProgramGoal, {
        headingId: "goal-test",
        heading: "Цель",
        target: { from: "A2", to: "B2" },
        shares: [
          { level: "A1", passed: 1, total: 60, share: 1 / 60 },
          { level: "B1", passed: 77, total: 86, share: 77 / 86 },
          { level: "B2", passed: 999, total: 1000, share: 999 / 1000 },
        ],
        level: { index: 0, plus: true },
        threshold: 0.9,
        coach: true,
      }),
  });
  app.mount(root);
  const rows = root.querySelectorAll(".rung");
  expect(rows[0]!.textContent).toContain("2%");
  expect(rows[1]!.textContent).toContain("< 90%");
  expect((rows[1]!.querySelector(".fill") as HTMLElement).style.width).toBe(`${(77 / 86) * 100}%`);
  expect(rows[2]!.textContent).toContain("< 100%");
  app.unmount();
});
