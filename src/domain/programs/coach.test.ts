import { describe, expect, it } from "vitest";
import levels from "./coach-data/coach-levels.json";
import map from "./coach-data/coach-map.json";
import weak from "./coach-data/coach-weak-map.json";
import { coachGoal, coachTarget, coachTopics } from "./coach";
import { golitsynskyProfile } from "../books/golitsynsky/reader";

const scale = ["A1", "A2", "B1", "B2"];

function editions(done: Record<string, number>) {
  const remaining = { ...done };
  return (Object.keys(levels) as (keyof typeof levels)[]).map((id) => ({
    book: { id },
    rows: levels[id].map((level, index) => {
      const completed = (remaining[level] ?? 0) > 0;
      if (completed) remaining[level]!--;
      return {
        unit: { id: String(index + 1) },
        progress: { lead: { done: completed ? 1 : 0, total: 1 } },
      };
    }),
  }));
}

describe("Coach", () => {
  it("@req PROG-017 assigns every unit a valid level and orders the goal endpoints", () => {
    for (const [id, count] of [
      ["essential-4", 115],
      ["english-4", 145],
    ] as const) {
      expect(levels[id]).toHaveLength(count);
      const rows = coachTopics(
        {
          id,
          units: levels[id].map((_, index) => ({
            id: String(count - index),
            title: "",
            exercises: [],
          })),
        },
        undefined,
        () => false,
        [],
      );
      for (const row of rows) {
        expect(scale).toContain(row.topic.level);
        expect(row.topic.level).toBe(levels[id][Number(row.unit.id) - 1]);
      }
    }
    expect(levels["english-4"][119]).toBe("B2");
    expect(scale.indexOf(coachTarget.from)).toBeLessThan(scale.indexOf(coachTarget.to));
    expect(coachTarget).toEqual({ from: "A2", to: "B2" });
    expect(coachGoal([]).shares.map(({ total }) => total)).toEqual([60, 85, 86, 29]);
  });

  it("@req PROG-002 @req PROG-003 applies unrounded thresholds and cumulative gaps", () => {
    for (const [counts, expected] of [
      [{ A1: 29 }, { index: -1, plus: false }],
      [{ A1: 30 }, { index: -1, plus: true }],
      [{ A1: 53 }, { index: -1, plus: true }],
      [{ A1: 54 }, { index: 0, plus: false }],
      [
        { A1: 60, A2: 42 },
        { index: 0, plus: false },
      ],
      [
        { A1: 60, A2: 43 },
        { index: 0, plus: true },
      ],
      [
        { A1: 60, A2: 76 },
        { index: 0, plus: true },
      ],
      [
        { A1: 60, A2: 77 },
        { index: 1, plus: false },
      ],
      [
        { A1: 53, A2: 85, B1: 86, B2: 29 },
        { index: -1, plus: true },
      ],
    ] as const) {
      expect(coachGoal(editions(counts)).level).toEqual(expected);
    }
    expect(coachGoal(editions({ A1: 30 })).shares[0]).toEqual({
      level: "A1",
      passed: 30,
      total: 60,
      share: 0.5,
    });
  });

  it("@req PROG-002 @req PROG-003 @req PROG-004 counts both books' nonempty leads independently of drills", () => {
    const all = editions({ A1: 60, A2: 85, B1: 86, B2: 29 });
    expect(coachGoal(all).level).toEqual({ index: 3, plus: false });
    const first = all[0]!.rows[0]!;
    first.progress.lead.done = 0;
    expect(coachGoal(all).level).toEqual({ index: 2, plus: true });
    first.progress.lead.done = 1;
    first.progress.lead.total = 2;
    expect(coachGoal(all).shares.reduce((sum, share) => sum + share.passed, 0)).toBe(259);
    first.progress.lead.total = 0;
    first.progress.lead.done = 0;
    expect(coachGoal(all).shares.reduce((sum, share) => sum + share.passed, 0)).toBe(259);
    expect(coachGoal([all[0]!]).shares.reduce((sum, share) => sum + share.total, 0)).toBe(260);
    expect(coachGoal([all[0]!]).shares.reduce((sum, share) => sum + share.passed, 0)).toBe(114);

    const book = { id: "essential-4", units: [{ id: "1", title: "", exercises: ["lead"] }] };
    const done = (pack: string) => pack === book.id;
    const without = coachTopics(book, undefined, done, []);
    const withDrills = coachTopics(
      book,
      { units: [{ id: "1", exercises: ["164", "165"] }] },
      done,
      [],
    );
    expect(without[0]!.progress.passed).toBe(true);
    expect(withDrills[0]!.progress.passed).toBe(false);
    expect(coachGoal([{ book, rows: without }])).toEqual(coachGoal([{ book, rows: withDrills }]));
    const other = { book: { id: "english-4" }, rows: [all[1]!.rows[0]!] };
    expect(
      coachGoal([{ book, rows: withDrills }, other]).shares.reduce(
        (sum, share) => sum + share.passed,
        0,
      ),
    ).toBe(2);
  });

  it("@req PROG-017 has every numeric row, distinct valid drills and all weak links", () => {
    for (const [id, count] of [
      ["essential-4", 115],
      ["english-4", 145],
    ] as const) {
      const rows: Record<string, string[]> = { ...map[id], ...weak[id] };
      expect(Object.keys(rows)).toHaveLength(count);
      for (let n = 1; n <= count; n++) {
        expect(rows[String(n)]).toBeDefined();
        const ids = rows[String(n)]!;
        expect(new Set(ids).size).toBe(ids.length);
        for (const exercise of ids) {
          expect(exercise).toMatch(/^[1-9]\d*$/u);
          expect(Number(exercise)).toBeGreaterThanOrEqual(1);
          expect(Number(exercise)).toBeLessThanOrEqual(golitsynskyProfile.count);
        }
      }
    }
    const weakRows = Object.values(weak).flatMap(Object.values);
    expect(weakRows.filter((row) => row.length === 1)).toHaveLength(11);
    expect(weakRows.filter((row) => row.length === 2)).toHaveLength(5);
    expect(map["essential-4"]["9"]).toEqual([]);
  });

  it("@req PROG-017 keeps every weaker match and only distinct installed drills", () => {
    for (const id of ["essential-4", "english-4"] as const) {
      const entries = Object.entries(weak[id]);
      const book = {
        id,
        units: entries.map(([unit]) => ({ id: unit, title: unit, exercises: ["lead"] })),
      };
      const exercises = entries.flatMap(([, ids]) => ids);
      const rows = coachTopics(book, { units: [{ id: "drills", exercises }] }, () => false, []);
      expect(rows.every((row) => row.weak)).toBe(true);
      expect(rows.map((row) => row.progress.drills.needed)).toEqual(
        entries.map(([, ids]) => ids.length),
      );
      expect(rows.every((row) => !row.progress.passed)).toBe(true);
    }
    const row = map["essential-4"]["1"];
    row.push("164", "9999");
    try {
      const projected = coachTopics(
        { id: "essential-4", units: [{ id: "1", title: "One", exercises: ["lead"] }] },
        { units: [{ id: "drills", exercises: ["164"] }] },
        () => false,
        [],
      );
      expect(projected[0]!.links.map((link) => link.exercise)).toEqual(["164"]);
    } finally {
      row.splice(-2);
    }
  });

  it("@req PROG-017 shared drill credit does not share lead progress", () => {
    const drill = { units: [{ id: "7", exercises: ["174"] }] };
    const completed = new Set(["golitsynsky-9/174", "essential-4/lead"]);
    const done = (pack: string, exercise: string) => completed.has(`${pack}/${exercise}`);
    const essential = coachTopics(
      { id: "essential-4", units: [{ id: "3", title: "First", exercises: ["lead"] }] },
      drill,
      done,
      [],
    )[0]!;
    const english = coachTopics(
      { id: "english-4", units: [{ id: "1", title: "Second", exercises: ["lead"] }] },
      drill,
      done,
      [],
    )[0]!;
    expect(essential.progress.passed).toBe(true);
    expect(english.progress.drills.done).toBe(1);
    expect(english.progress.passed).toBe(false);
  });

  it("@req PROG-017 @req PROG-001 filters unavailable drills, separates lead progress and keeps empty rows", () => {
    const book = {
      id: "essential-4",
      units: [
        { id: "1", title: "One", exercises: ["1.1"] },
        { id: "9", title: "Nine", exercises: ["9.1"] },
      ],
    };
    const done = new Set(["essential-4/1.1", "golitsynsky-9/164"]);
    const isDone = (pack: string, exercise: string) => done.has(`${pack}/${exercise}`);
    for (const [exercises, needed, passed] of [
      [[], 0, true],
      [["164"], 1, true],
      [["164", "165", "999"], 2, false],
    ] as const) {
      const rows = coachTopics(book, { units: [{ id: "7", exercises }] }, isDone, []);
      const unfinished = coachTopics(book, { units: [{ id: "7", exercises }] }, () => false, []);
      expect(unfinished[0]!.progress.passed).toBe(false);
      expect(rows[0]!.progress.drills.needed).toBe(needed);
      expect(rows[0]!.progress.passed).toBe(passed);
      expect(rows[1]!.progress.passed).toBe(false);
      expect(rows[1]!.weak).toBe(false);
    }
    const other = coachTopics(
      { ...book, id: "english-4" },
      { units: [{ id: "7", exercises: ["164"] }] },
      isDone,
      [],
    );
    expect(other[0]!.progress.lead.done).toBe(0);
    expect(
      coachTopics(book, { units: [{ id: "7", exercises: ["164", "165"] }] }, isDone, ["1"])[0]!
        .waived,
    ).toBe(true);
  });
});
