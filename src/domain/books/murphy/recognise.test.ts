import { expect, it } from "vitest";
import type { TextRun } from "../lines";
import type { PageText } from "../types";
import { englishProfile, essentialProfile, type MurphyProfile } from "./profiles";
import { recogniseMurphy } from "./recognise";

const run = (text: string, x: number, y: number, size = 10): TextRun => ({
  text,
  x,
  y,
  size,
  width: text.length * 4,
});
const page = (number: number, ...runs: TextRun[]): PageText => ({ page: number, runs, lines: [] });
const profile: MurphyProfile = {
  id: "essential-4",
  title: "Original",
  badges: [[100], [110]],
  keyFrom: 6,
  keyStarts: [30, 45],
  keyPitch: 150,
  open: [],
  selfCheck: [],
  manualKeys: [],
};
const document = { sha256: "a".repeat(64), pages: 15 };
const pages = [
  page(3, run("Unit 1", 112, 60, 29)),
  page(5, run("1.1", 90, 91), run("Choose", 125, 91), run("1. fruit ___", 125, 110)),
  page(7, run("Unit 2", 112, 60, 29)),
  page(8, run("2.1", 90, 101), run("Choose", 125, 101), run("1. colour ___", 125, 120)),
  page(11, run("1.1", 30, 80), run("1. apple", 30, 100)),
  page(14, run("2.1", 45, 80), run("1. blue", 45, 100)),
];

it.each(["essential-4", "english-4"] as const)(
  "@req BOOK-004 @req PACK-005 locates independently shifted units and keys for %s",
  (id) => {
    const result = recogniseMurphy({ ...profile, id }, pages, document);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pack.units.map((unit) => unit.pages)).toEqual([
      [{ document: "book", from: 3, to: 5 }],
      [{ document: "book", from: 7, to: 8 }],
    ]);
    expect(result.pack.units[1]?.exercises[0]).toMatchObject({
      pages: [{ document: "book", from: 8, to: 8 }],
      items: [{ id: "1", accept: ["blue"] }],
    });
  },
);

it.each([essentialProfile, englishProfile])(
  "@req BOOK-004 recognises the complete $id numbering",
  (edition) => {
    const input: PageText[] = [];
    const ids: string[] = [];
    for (const [index, badges] of edition.badges.entries()) {
      const unit = index + 1;
      input.push(page(unit * 3, run(`Unit ${unit}`, 112, 60, 29)));
      const exerciseRuns: TextRun[] = [];
      for (const [position, bottom] of badges.entries()) {
        const id = `${unit}.${position + 1}`;
        exerciseRuns.push(
          run(id, 90, bottom - 9),
          run("Choose", 125, bottom - 12),
          run("1. original ___", 125, bottom + 5),
        );
        if (!edition.open.includes(id)) ids.push(id);
      }
      input.push(page(unit * 3 + 1, ...exerciseRuns));
    }
    for (let offset = 0; offset < ids.length; offset += 18) {
      const index = offset / 18;
      const keyRuns: TextRun[] = [];
      for (const [position, id] of ids.slice(offset, offset + 18).entries()) {
        const x = edition.keyStarts[index]! + Math.floor(position / 6) * edition.keyPitch;
        const y = 80 + (position % 6) * 150;
        keyRuns.push(run(id, x, y), run("1. original", x, y + 15));
      }
      input.push(page(edition.badges.length * 3 + 10 + index * 2, ...keyRuns));
    }
    const result = recogniseMurphy(edition, input, document);
    if (!result.ok) throw new Error(JSON.stringify(result.problems.slice(0, 10)));
    expect(result.pack.units).toHaveLength(edition.badges.length);
  },
);

it.each([
  {
    id: "essential-4" as const,
    count: 71,
    keyFrom: 276,
    start: 31,
    pitch: 154.8,
    marker: "711.1",
    y: 410.3,
  },
  {
    id: "english-4" as const,
    count: 86,
    keyFrom: 345,
    start: 48,
    pitch: 232.1,
    marker: "86.1 10",
    y: 665.28,
  },
  {
    id: "english-4" as const,
    count: 86,
    keyFrom: 348,
    start: 85,
    pitch: 232.1,
    marker: "86.1 10",
    y: 239.03,
  },
])("@req BOOK-004 preserves shifted $id printed-label calibration", (calibration) => {
  const edition: MurphyProfile = {
    ...profile,
    id: calibration.id,
    badges: Array.from({ length: calibration.count }, () => [100]),
    keyFrom: calibration.keyFrom,
    keyStarts: [calibration.start],
    keyPitch: calibration.pitch,
  };
  const input: PageText[] = [];
  const keyRuns: TextRun[] = [];
  for (let unit = 1; unit <= calibration.count; unit++) {
    input.push(page(unit * 3, run(`Unit ${unit}`, 112, 60, 29)));
    input.push(
      page(
        unit * 3 + 1,
        run(`${unit}.1`, 90, 91),
        run("Choose", 125, 91),
        run("1. answer ___", 125, 110),
      ),
    );
    const last = unit === calibration.count;
    const x = calibration.start + (last ? calibration.pitch : 0);
    const y = last ? calibration.y : 42 + (unit - 1) * 11;
    keyRuns.push(run(last ? calibration.marker : `${unit}.1`, x, y), run("1. original", x, y + 4));
  }
  input.push(page(400, ...keyRuns));
  const result = recogniseMurphy(edition, input, { ...document, pages: 400 });
  if (!result.ok) throw new Error(JSON.stringify(result.problems.slice(0, 5)));
  expect(result.pack.units.at(-1)?.exercises[0]).toMatchObject({
    items: [{ id: "1", accept: ["original"] }],
    pages: [{ document: "book", from: calibration.count * 3 + 1, to: calibration.count * 3 + 1 }],
  });
});

it("@req BOOK-004 keeps a shifted key continuation on the next logical page", () => {
  const single = { ...profile, badges: [[100]], keyStarts: [30, 45] };
  const input = [
    page(3, run("Unit 1", 112, 60, 29)),
    page(
      5,
      run("1.1", 90, 91),
      run("Choose", 125, 91),
      run("1. first ___", 125, 110),
      run("2. second ___", 125, 120),
    ),
    page(9, run("1.1", 30, 80), run("1. apple", 30, 1060)),
    page(11, run("2. green pear", 45, 80)),
  ];
  const result = recogniseMurphy(single, input, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    items: [
      { id: "1", accept: ["apple"] },
      { id: "2", accept: ["green pear"] },
    ],
  });
});

it("@req BOOK-004 refuses a standalone note indistinguishable from a key continuation", () => {
  const single = { ...profile, badges: [[100]], keyStarts: [30, 45] };
  const input = [
    page(3, run("Unit 1", 112, 60, 29)),
    page(
      5,
      run("1.1", 90, 91),
      run("Choose", 125, 91),
      run("1. first ___", 125, 110),
      run("2. second ___", 125, 120),
    ),
    page(9, run("1.1", 30, 80), run("1. apple", 30, 100), run("2. green", 30, 1060)),
    page(11, run("pear", 45, 80)),
  ];
  expect(recogniseMurphy(single, input, document)).toMatchObject({
    ok: false,
    problems: [{ kind: "key-repeated", id: "", page: 11 }],
  });
});

it("@req BOOK-004 skips a note when only the interpretation without it pairs all items", () => {
  const edition = { ...profile, badges: [[100, 200]], keyStarts: [30, 45, 45] };
  const input = [
    page(3, run("Unit 1", 112, 60, 29)),
    page(
      5,
      run("1.1", 90, 91),
      run("Choose", 125, 91),
      run("1. first ___", 125, 110),
      run("2. second ___", 125, 120),
      run("1.2", 90, 191),
      run("Choose", 125, 191),
      run("1. colour ___", 125, 210),
    ),
    page(9, run("1.1", 30, 80), run("1. apple", 30, 100), run("2. green", 30, 1060)),
    page(10, run("1. irrelevant", 45, 80)),
    page(11, run("1.2", 45, 200), run("1. blue", 45, 215)),
  ];
  const result = recogniseMurphy(edition, input, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    items: [
      { id: "1", accept: ["apple"] },
      { id: "2", accept: ["green"] },
    ],
  });
});

it.each(["essential-4", "english-4"] as const)(
  "@req BOOK-004 joins split heading and badge runs for %s",
  (id) => {
    const input = pages.map((p) =>
      p.page === 3
        ? page(3, run("Unit", 112, 60, 29), run("1", 133, 60, 29))
        : p.page === 5
          ? page(
              5,
              run("1.", 90, 91),
              run("1", 98, 91),
              run("Choose", 125, 91),
              run("1. fruit ___", 125, 110),
            )
          : p,
    );
    expect(recogniseMurphy({ ...profile, id }, input, document).ok).toBe(true);
  },
);

it.each(["essential-4", "english-4"] as const)(
  "@req BOOK-004 joins a unit heading split across the badge boundary for %s",
  (id) => {
    const input = pages.map((p) =>
      p.page === 3 ? page(3, run("Unit", 90, 60, 29), run("1", 150, 60, 29)) : p,
    );
    const result = recogniseMurphy({ ...profile, id }, input, document);
    if (!result.ok) throw new Error(JSON.stringify(result.problems));
    expect(result.pack.units[0]?.title).toBe("Unit 1");
  },
);

it.each(["essential-4", "english-4"] as const)(
  "@req BOOK-004 resolves marker fragments beyond the start boundary for %s",
  (id) => {
    const input = pages.map((p) =>
      p.page === 3
        ? page(3, run("Unit", 170, 60, 29), run("1", 220, 60, 29))
        : p.page === 5
          ? page(
              5,
              run("1.", 98, 91),
              run("1", 112, 91),
              run("Choose", 125, 91),
              run("1. fruit ___", 125, 110),
            )
          : p,
    );
    const result = recogniseMurphy({ ...profile, id }, input, document);
    if (!result.ok) throw new Error(JSON.stringify(result.problems));
    expect(result.pack.units[0]?.title).toBe("Unit 1");
    expect(result.pack.units[0]?.exercises[0]).toMatchObject({
      task: "Choose",
      items: [{ id: "1", accept: ["apple"] }],
    });
  },
);

it("@req BOOK-004 preserves task text drawn in the badge run", () => {
  const input = pages.map((p) =>
    p.page === 5 ? page(5, run("1.1 Choose", 98, 91), run("1. fruit ___", 125, 110)) : p,
  );
  const result = recogniseMurphy(profile, input, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    task: "Choose",
    items: [{ id: "1", accept: ["apple"] }],
  });
});

it("@req BOOK-004 reports a competing heading before missing practice", () => {
  const result = recogniseMurphy(
    profile,
    [...pages, page(4, run("Unit 2", 112, 60, 29))],
    document,
  );
  expect(result).toMatchObject({ ok: false, problems: [{ kind: "unit-repeated", id: "2" }] });
  const sameLine = pages.map((p) =>
    p.page === 7 ? page(7, run("Unit 2", 112, 60, 29), run("Unit 2", 150, 60, 29)) : p,
  );
  expect(recogniseMurphy(profile, sameLine, document)).toMatchObject({
    ok: false,
    problems: [{ kind: "unit-repeated", id: "2" }],
  });
});

it.each([
  [20, 45],
  [45, 45],
  [195, 195],
  [345, 345],
  [900, 345],
])("@req BOOK-004 rejects a competing note before a key continuation at x=%i", (x, labelX) => {
  const edition = { ...profile, badges: [[100, 200]], keyStarts: [30, 45, 45] };
  const input = [
    page(3, run("Unit 1", 112, 60, 29)),
    page(
      5,
      run("1.1", 90, 91),
      run("Choose", 125, 91),
      run("1. fruit ___", 125, 110),
      run("2. fruit ___", 125, 120),
      run("1.2", 90, 191),
      run("Choose", 125, 191),
      run("1. colour ___", 125, 210),
    ),
    page(9, run("1.1", 30, 80), run("1. apple", 30, 100), run("2. green", 30, 1060)),
    page(10, run("A note", 45, 80)),
    page(11, run("pear", x, 160), run("1.2", labelX, 200), run("1. blue", labelX, 215)),
  ];
  expect(recogniseMurphy(edition, input, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-repeated", id: "", page: 10 }]),
  });
  const result = recogniseMurphy(
    edition,
    input.filter((candidate) => candidate.page !== 10),
    document,
  );
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    items: [
      { id: "1", accept: ["apple"] },
      { id: "2", accept: ["green pear"] },
    ],
  });
  expect(result.pack.units[0]?.exercises[1]).toMatchObject({
    items: [{ id: "1", accept: ["blue"] }],
  });
});

it("@req PACK-006 refuses unnumbered notes in place of numbered answers", () => {
  const input = pages.map((p) =>
    p.page === 11 ? page(11, run("1.1", 30, 80), run("A note", 30, 100)) : p,
  );
  expect(recogniseMurphy(profile, input, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
  const manual = recogniseMurphy({ ...profile, manualKeys: ["1.1"] }, input, document);
  expect(manual.ok && manual.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    model: "A note",
  });
});

it.each(["___", "...", "…", "□□", "＿＿", ""])(
  "@req PACK-006 refuses missing answers for a preceding %s blank",
  (blank) => {
    const input = pages.map((p) =>
      p.page === 5
        ? page(
            5,
            run("1.1", 90, 91),
            run("Choose", 125, 91),
            run("1. solved example", 125, 110),
            run(`2. first ${blank}`, 125, 120),
            run("3. second ___", 125, 130),
          )
        : p.page === 11
          ? page(11, run("1.1", 30, 80), run("3. pear", 30, 110))
          : p,
    );
    expect(recogniseMurphy(profile, input, document)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
    });
    const complete = input.map((p) =>
      p.page === 11
        ? page(11, run("1.1", 30, 80), run("2. apple", 30, 95), run("3. pear", 30, 110))
        : p,
    );
    const result = recogniseMurphy(profile, complete, document);
    if (!result.ok) throw new Error(JSON.stringify(result.problems));
    expect(result.pack.units[0]?.exercises[0]).toMatchObject({
      items: [
        { id: "2", accept: ["apple"] },
        { id: "3", accept: ["pear"] },
      ],
    });
  },
);

it("@req PACK-006 retains completed examples before the first keyed item", () => {
  const input = pages.map((p) =>
    p.page === 5
      ? page(
          5,
          run("1.1", 90, 91),
          run("Choose", 125, 91),
          run("1. Example completed one", 125, 110),
          run("2. Example completed two", 125, 120),
          run("3. answer ___", 125, 130),
        )
      : p.page === 11
        ? page(11, run("1.1", 30, 80), run("3. pear", 30, 110))
        : p,
  );
  const result = recogniseMurphy(profile, input, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    items: [{ id: "3", accept: ["pear"] }],
  });
});

it.each([
  ["essential-4", "1.1", 5, 11, 91, 30],
  ["english-4", "2.1", 8, 14, 101, 45],
] as const)(
  "@req PACK-006 recognises one completed unmarked example for %s exercise %s",
  (edition, id, exercisePage, keyPage, y, keyX) => {
    const input = (first: string, second: string, third: string, omitSecond = false) =>
      pages.map((p) =>
        p.page === exercisePage
          ? page(
              exercisePage,
              run(id, 90, y),
              run("Choose", 125, y),
              run(`1. ${first}`, 125, y + 19),
              run(`2. ${second}`, 125, y + 29),
              run(`3. ${third}`, 125, y + 39),
            )
          : p.page === keyPage
            ? page(
                keyPage,
                run(id, keyX, 80),
                ...(omitSecond ? [] : [run("2. cat", keyX, 100)]),
                run("3. dog", keyX, 110),
              )
            : p,
      );

    const result = recogniseMurphy(
      { ...profile, id: edition },
      input("A fox", "A", "A ___"),
      document,
    );
    if (!result.ok) throw new Error(JSON.stringify(result.problems));
    const exercise = result.pack.units.flatMap((unit) => unit.exercises).find((e) => e.id === id);
    expect(exercise).toMatchObject({
      type: "items",
      items: [
        { id: "2", accept: ["cat"] },
        { id: "3", accept: ["dog"] },
      ],
    });

    for (const [first, second, third, omitSecond] of [
      ["A", "A", "A ___", false],
      ["A ___", "A", "A ___", false],
      ["B fox", "A", "A ___", false],
      ["A fox", "A", "___", false],
      ["A fox", "A", "A ___ ___", false],
      ["A fox", "A", "A ___", true],
      ["A fox", "A dog", "A ___", true],
    ] as const) {
      expect(
        recogniseMurphy(
          { ...profile, id: edition },
          input(first, second, third, omitSecond),
          document,
        ),
      ).toMatchObject({
        ok: false,
        problems: expect.arrayContaining([{ kind: "key-mismatch", id }]),
      });
    }
  },
);

it("@req PACK-006 refuses unmarked or absent examples even without visible blanks", () => {
  for (const first of ["1. A fox", ""]) {
    const input = pages.map((p) =>
      p.page === 5
        ? page(
            5,
            run("1.1", 90, 91),
            run("Choose", 125, 91),
            ...(first ? [run(first, 125, 110)] : []),
            run("2. A", 125, 120),
            run("3. answer ___", 125, 130),
          )
        : p.page === 11
          ? page(11, run("1.1", 30, 80), run("2. apple", 30, 100), run("3. pear", 30, 110))
          : p,
    );
    expect(recogniseMurphy(profile, input, document)).toMatchObject({
      ok: false,
      problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
    });
  }
});

it("@req BOOK-004 accepts a numbered theory badge and ordinal exercise badge", () => {
  const input = pages.map((p) =>
    p.page === 3
      ? page(3, run("1", 30, 60, 37), run("Title", 125, 65, 29))
      : p.page === 5
        ? page(5, run("1", 90, 91), run("Choose", 125, 91), run("1. fruit ___", 125, 110))
        : p,
  );
  const result = recogniseMurphy(profile, [...input, { page: 15, lines: [] }], document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.title).toBe("Title");
});

it("@req BOOK-004 rejects competing practice pages and duplicate badge markers", () => {
  const duplicatedPage = [...pages, page(6, ...pages[1]!.runs!)];
  expect(recogniseMurphy(profile, duplicatedPage, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "exercise-repeated", id: "1" }]),
  });
  const sameLine = pages.map((p) => (p.page === 5 ? page(5, ...p.runs!, run("1.1", 104, 91)) : p));
  expect(recogniseMurphy(profile, sameLine, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "exercise-repeated", id: "1.1", page: 5 }]),
  });
  const edition = { ...profile, badges: [[100, 200], [110]] };
  const duplicatedBadge = pages.map((p) =>
    p.page === 5
      ? page(
          5,
          ...p.runs!,
          run("1.1", 90, 96),
          run("1.2", 90, 191),
          run("Choose", 125, 191),
          run("1. object ___", 125, 210),
        )
      : p,
  );
  expect(recogniseMurphy(edition, duplicatedBadge, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "exercise-repeated", id: "1.1", page: 5 }]),
  });
  const missingBadge = duplicatedBadge.map((p) =>
    p.page === 5
      ? page(
          5,
          ...p.runs!.filter(({ text }) => text !== "1.2" && text !== "1.1"),
          run("1.1", 90, 91),
        )
      : p,
  );
  expect(recogniseMurphy(edition, missingBadge, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "exercise-missing", id: "1.2", page: 5 }]),
  });
});

it("@req PACK-006 refuses unexpected, repeated, missing and surplus key labels", () => {
  for (const [keyPage, kind, id] of [
    [page(14, run("3.1", 45, 80), run("1. blue", 45, 100)), "key-unexpected", "3.1"],
    [page(14, run("1.1", 45, 80), run("1. blue", 45, 100)), "key-repeated", "1.1"],
  ] as const) {
    expect(
      recogniseMurphy(
        profile,
        pages.map((p) => (p.page === 14 ? keyPage : p)),
        document,
      ),
    ).toMatchObject({ ok: false, problems: expect.arrayContaining([{ kind, id, page: 14 }]) });
  }
  expect(
    recogniseMurphy(
      profile,
      pages.filter((p) => p.page !== 14),
      document,
    ),
  ).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-missing", id: "2.1" }]),
  });
  expect(
    recogniseMurphy(profile, [...pages, page(15, run("2.1", 30, 80))], document),
  ).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-unexpected", id: "", page: 15 }]),
  });
});

it("@req BOOK-004 reports the physical page of an empty exercise", () => {
  const edition = { ...profile, badges: [[100, 200], [110]] };
  const input = pages
    .map((p) => (p.page === 5 ? page(5, ...p.runs!, run("1.2", 90, 191)) : p))
    .map((p) =>
      p.page === 11 ? page(11, ...p.runs!, run("1.2", 180, 80), run("1. answer", 180, 100)) : p,
    );
  expect(recogniseMurphy(edition, input, document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "exercise-empty", id: "1.2", page: 5 }]),
  });
});

it.each(["essential-4", "english-4"] as const)(
  "@req PACK-006 rejects missing numbered prompts for %s without falling back to text",
  (id) => {
    for (const prompt of [[], [run("A free-text prompt", 125, 110)]]) {
      const input = pages.map((p) =>
        p.page === 5 ? page(5, run("1.1", 90, 91), run("Choose", 125, 91), ...prompt) : p,
      );
      expect(recogniseMurphy({ ...profile, id }, input, document)).toMatchObject({
        ok: false,
        problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
      });
    }
  },
);

it("@req PACK-006 retains unnumbered text layouts and explicit exceptions", () => {
  const input = pages.map((p) =>
    p.page === 5
      ? page(5, run("1.1", 90, 91), run("Write a message", 125, 91))
      : p.page === 11
        ? page(11, run("1.1", 30, 80), run("A short note", 30, 100))
        : p,
  );
  const oneLine = recogniseMurphy(profile, input, document);
  if (!oneLine.ok) throw new Error(JSON.stringify(oneLine.problems));
  expect(oneLine.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    task: "Write a message",
    model: "A short note",
  });
  const genuine = input.map((p) =>
    p.page === 5 ? page(5, ...p.runs!, run("Your friend writes to you.", 125, 110)) : p,
  );
  const result = recogniseMurphy(profile, genuine, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    prompt: "Your friend writes to you.",
    model: "A short note",
  });
  for (const edition of [
    { ...profile, manualKeys: ["1.1"] },
    { ...profile, selfCheck: ["1.1"] },
  ]) {
    const exception = recogniseMurphy(edition, input, document);
    if (!exception.ok) throw new Error(JSON.stringify(exception.problems));
    expect(exception.pack.units[0]?.exercises[0]).toMatchObject({
      type: "text",
      model: "A short note",
    });
  }
  const open = recogniseMurphy({ ...profile, open: ["1.1"] }, input, document);
  if (!open.ok) throw new Error(JSON.stringify(open.problems));
  expect(open.pack.units[0]?.exercises[0]).toMatchObject({ type: "open" });

  const numberedKey = input.map((p) =>
    p.page === 11 ? page(11, run("1.1", 30, 80), run("1. apple", 30, 100)) : p,
  );
  for (const [edition, type] of [
    [{ ...profile, manualKeys: ["1.1"] }, "text"],
    [{ ...profile, selfCheck: ["1.1"] }, "text"],
    [{ ...profile, open: ["1.1"] }, "open"],
  ] as const) {
    const exception = recogniseMurphy(edition, numberedKey, document);
    if (!exception.ok) throw new Error(JSON.stringify(exception.problems));
    expect(exception.pack.units[0]?.exercises[0]).toMatchObject({ type });
  }
});

it("@req PACK-006 keeps explicit self-check models and open exercises", () => {
  const input = pages
    .map((p) => (p.page === 11 ? page(11, run("1.1", 30, 80), run("A note", 30, 100)) : p))
    .filter((p) => p.page !== 14);
  const edition = { ...profile, selfCheck: ["1.1"], open: ["2.1"] };
  const result = recogniseMurphy(edition, input, document);
  if (!result.ok) throw new Error(JSON.stringify(result.problems));
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({ type: "text", model: "A note" });
  expect(result.pack.units[1]?.exercises[0]).toMatchObject({ type: "open" });
});

it.each(["essential-4", "english-4"] as const)(
  "@req PACK-006 @req BOOK-004 rejects missing and ambiguous evidence for %s",
  (id) => {
    const selected = { ...profile, id };
    expect(recogniseMurphy(selected, [], document).ok).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        pages.filter((p) => p.page !== 7),
        document,
      ).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(selected, [...pages, page(4, run("Unit 1", 112, 60, 29))], document).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        pages.map((p) => (p.page === 5 ? page(5, run("Choose", 125, 91)) : p)),
        document,
      ).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        pages.map((p) => (p.page === 5 ? page(5, ...p.runs!, run("1.1", 90, 92)) : p)),
        document,
      ).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        pages.map((p) =>
          p.page === 14 ? page(14, run("1.1", 45, 80), run("1. blue", 45, 100)) : p,
        ),
        document,
      ).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        pages.map((p) =>
          p.page === 14 ? page(14, run("2.1", 90, 80), run("1. blue", 90, 100)) : p,
        ),
        document,
      ).ok,
    ).toBe(false);
    expect(
      recogniseMurphy(
        selected,
        [
          ...pages.filter((p) => p.page < 11),
          page(11, run("2.1", 30, 80), run("1. blue", 30, 100)),
          page(14, run("1.1", 45, 80), run("1. apple", 45, 100)),
        ],
        document,
      ).ok,
    ).toBe(false);
  },
);
