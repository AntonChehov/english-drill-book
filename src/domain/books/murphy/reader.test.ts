import { expect, it } from "vitest";
import { validatePack } from "../../packs/validate";
import type { Line, PageText } from "../types";
import type { MurphyProfile } from "./profiles";
import { readMurphy } from "./reader";

const line = (text: string, x: number, y: number): Line => ({ text, x, y, size: 10 });
const page = (number: number, ...lines: Line[]): PageText => ({ page: number, lines });
const run = (text: string, x: number, y: number) => ({
  text,
  x,
  y,
  width: text.length * 4,
  size: 10,
});
const profile: MurphyProfile = {
  id: "essential-4",
  title: "Original practice",
  badges: [[100, 200, 300]],
  keyFrom: 4,
  keyStarts: [30],
  keyPitch: 150,
  open: ["1.3"],
  selfCheck: [],
  manualKeys: [],
};
const document = { sha256: "a".repeat(64), pages: 4 };
const tasks = page(
  3,
  line("Choose a fruit", 125, 90),
  line("1. solved example", 125, 110),
  line("2. round ___", 125, 120),
  line("continued prompt", 125, 130),
  line("3. yellow ___", 125, 140),
  line("Describe a place", 125, 190),
  line("A made-up place", 125, 210),
  line("Write freely", 125, 290),
  line("Your own answer", 125, 310),
);
const keys = page(
  4,
  line("1 . 1", 30, 80),
  line("2. apple", 40, 95),
  line("3. lemon", 40, 110),
  line("1.2", 180, 80),
  line("A small village", 190, 95),
);

it("@req PACK-005 pairs numbered keys by ID, keeps wrapped prompts and allows a solved example and open task", () => {
  const result = readMurphy(profile, [tasks, keys], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(validatePack(result.pack)).toMatchObject({ ok: true });
  expect(result.pack.units[0]?.exercises).toEqual([
    {
      id: "1.1",
      type: "items",
      task: "Choose a fruit",
      pages: [{ document: "book", from: 3, to: 3 }],
      items: [
        { id: "2", prompt: "round ___ continued prompt", accept: ["apple"] },
        { id: "3", prompt: "yellow ___", accept: ["lemon"] },
      ],
    },
    {
      id: "1.2",
      type: "text",
      task: "Describe a place",
      prompt: "A made-up place",
      pages: [{ document: "book", from: 3, to: 3 }],
      model: "A small village",
    },
    {
      id: "1.3",
      type: "open",
      task: "Write freely",
      prompt: "Your own answer",
      pages: [{ document: "book", from: 3, to: 3 }],
    },
  ]);
  expect(result.pack.units[0]?.pages).toEqual([{ document: "book", from: 2, to: 3 }]);
});

it("@req PACK-006 applies blank-prefix verification only to recognised copies", () => {
  const single = { ...profile, badges: [[100]], open: [] };
  const practice = page(
    3,
    line("Choose", 125, 90),
    line("1. solved example", 125, 110),
    line("2. missing ___", 125, 120),
    line("3. another ___", 125, 130),
  );
  const answer = page(4, line("1.1", 30, 80), line("3. pear", 40, 100));
  expect(readMurphy(single, [practice, answer], document).ok).toBe(true);
  expect(readMurphy(single, [practice, answer], document, true)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
});

it("@req PACK-006 keeps the exact reader fallback but rejects inverse numbered pairing", () => {
  const single = { ...profile, badges: [[100]], open: [] };
  const practice = page(3, line("Choose", 125, 90));
  const answer = page(4, line("1.1", 30, 80), line("1. apple", 40, 100));
  const exact = readMurphy(single, [practice, answer], document);
  expect(exact.ok && exact.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    model: "1. apple",
  });
  expect(readMurphy(single, [practice, answer], document, true)).toMatchObject({
    ok: false,
    problems: [{ kind: "key-mismatch", id: "1.1" }],
  });
});

it("@req PACK-005 rejects missing, repeated, unexpected and unpaired keys", () => {
  const broken = page(
    4,
    line("1.1", 30, 80),
    line("2. apple", 40, 95),
    line("1.1", 30, 120),
    line("2. pear", 40, 135),
    line("2.1", 180, 80),
    line("answer", 190, 95),
  );
  const result = readMurphy(profile, [tasks, broken], document);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("Expected problems");
  expect(result.problems).toEqual(
    expect.arrayContaining([
      { kind: "key-repeated", id: "1.1", page: 4 },
      { kind: "key-missing", id: "1.2" },
      { kind: "key-unexpected", id: "2.1" },
      { kind: "key-mismatch", id: "1.1" },
    ]),
  );
});

it("@req PACK-005 recognizes calibrated labels and refuses missing exercise text", () => {
  const labels: MurphyProfile = {
    ...profile,
    badges: [[]],
    keyFrom: 276,
    keyStarts: [31],
  };
  const result = readMurphy(labels, [page(276, line("711.4", 181, 410.3))], document);
  expect(result).toEqual({ ok: false, problems: [{ kind: "key-unexpected", id: "71.4" }] });
  const english: MurphyProfile = {
    ...labels,
    id: "english-4",
    keyFrom: 345,
    keyStarts: [48, 88, 48, 85],
  };
  const adjusted = readMurphy(
    english,
    [page(345, line("86.4 10", 48, 665.28)), page(348, line("100.4 12", 85, 239.03))],
    document,
  );
  expect(adjusted).toEqual({
    ok: false,
    problems: [
      { kind: "key-unexpected", id: "86.4" },
      { kind: "key-unexpected", id: "100.4" },
    ],
  });
  const missing = readMurphy(profile, [keys], document);
  expect(missing).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([
      { kind: "exercise-empty", id: "1.1", page: 3 },
      { kind: "exercise-empty", id: "1.3", page: 3 },
    ]),
  });
});

it("@req PACK-005 aligns columns and wrapped runs by item ID, retaining a worked-example prefix", () => {
  const practice: PageText = {
    ...tasks,
    runs: [
      run("1. example", 125, 110),
      run("2", 125, 120),
      run("round ___", 140, 120),
      run("3", 300, 110),
      run("yellow ___", 315, 110),
    ],
  };
  const answers: PageText = {
    ...keys,
    runs: [
      run("2", 30, 95),
      run("apple", 45, 95),
      run("3", 30, 110),
      run("lemon", 45, 110),
      run("A small village", 190, 95),
    ],
  };
  const result = readMurphy(profile, [practice, answers], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "2", prompt: "round ___", accept: ["apple"] },
      { id: "3", prompt: "yellow ___", accept: ["lemon"] },
    ],
  });
});

it("@req PACK-005 keeps picture-only items and does not duplicate nearby key runs", () => {
  const practice: PageText = {
    ...tasks,
    runs: [
      run("1. example", 125, 110),
      run("2", 125, 120),
      run("round ___", 140, 120),
      run("3", 300, 110),
    ],
  };
  const answers: PageText = {
    page: 4,
    lines: [
      line("1.1", 30, 80),
      line("2 apple", 30, 95),
      line("continuation", 30, 96.1),
      line("3 lemon", 30, 110),
      line("1.2", 180, 80),
      line("A small village", 190, 95),
    ],
    runs: [
      run("2", 30, 95.6),
      run("apple", 45, 95.6),
      run("3", 30, 110),
      run("lemon", 45, 110),
      run("A small village", 190, 95),
    ],
  };
  const result = readMurphy(profile, [practice, answers], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "2", prompt: "round ___", accept: ["apple"] },
      { id: "3", prompt: "…", accept: ["lemon"] },
    ],
  });
});

it("@req PACK-005 ignores an isolated numeric outlier only when the remaining IDs match completely", () => {
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. example", 125, 110),
    line("2. apple ___", 125, 120),
    line("3. lemon ___", 125, 130),
    line("98. stray", 125, 140),
    ...tasks.lines.filter(({ y }) => y >= 180),
  );
  const result = readMurphy(profile, [practice, keys], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "2", prompt: "apple ___" },
      { id: "3", prompt: "lemon ___" },
    ],
  });
});

it("@req PACK-005 joins matching labels in two sides of an exercise", () => {
  const practice: PageText = {
    ...tasks,
    runs: [
      run("1. example", 125, 110),
      run("2. first", 125, 120),
      run("3. second", 125, 130),
      run("1. sample", 500, 110),
      run("2. option", 500, 120),
      run("3. choice", 500, 130),
    ],
  };
  const answers: PageText = { ...keys, runs: [run("2. apple", 30, 95), run("3. lemon", 30, 110)] };
  const result = readMurphy({ ...profile, id: "english-4" }, [practice, answers], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "2", prompt: "first — option" },
      { id: "3", prompt: "second — choice" },
    ],
  });
});

it("@req PACK-005 keeps the full key for a calibrated self-check exercise", () => {
  const ambiguous = page(
    4,
    line("1.1", 30, 80),
    line("2. apple", 40, 95),
    line("4. lemon", 40, 110),
    line("1.2", 180, 80),
    line("A small village", 190, 95),
  );
  const result = readMurphy({ ...profile, selfCheck: ["1.1"] }, [tasks, ambiguous], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    model: "2. apple\n4. lemon",
  });
});

it("@req PACK-005 takes a unit title from its theory page without its printed numeral", () => {
  const theory: PageText = {
    page: 2,
    lines: [],
    runs: [
      { ...run("1", 30, 60), size: 37 },
      { ...run("Original heading", 125, 60), size: 29 },
      { ...run("small text", 125, 75), size: 10 },
    ],
  };
  const result = readMurphy(profile, [theory, tasks, keys], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.title).toBe("Original heading");
});

it("@req PACK-005 keeps a sample for a genuinely open response", () => {
  const sample = page(
    4,
    ...keys.lines,
    line("1.3", 180, 120),
    line("A personal example", 190, 135),
  );
  const result = readMurphy(profile, [tasks, sample], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[2]).toMatchObject({
    type: "open",
    sample: "A personal example",
  });
});

it("@req PACK-005 rejects a numbered tail that has no key", () => {
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. example", 125, 110),
    line("2. apple ___", 125, 120),
    line("3. lemon ___", 125, 130),
    line("5. peach ___", 125, 140),
    line("6. melon ___", 125, 150),
    ...tasks.lines.filter(({ y }) => y >= 180),
  );
  const result = readMurphy(profile, [practice, keys], document);
  expect(result).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
});

it("@req PACK-005 ends the previous answer and model at a key-section unit heading", () => {
  const boundaries = page(
    4,
    line("1.1", 30, 80),
    line("2. apple", 40, 95),
    line("3. lemon", 40, 110),
    line("U n i t 2", 30, 125),
    line("not an answer", 40, 140),
    line("1.2", 180, 80),
    line("A small village", 190, 95),
    line("Unit 7", 190, 105),
    line("Unit 3", 180, 120),
    line("not a model", 190, 135),
    line("1.3", 330, 80),
    line("A personal example", 340, 95),
    line("Un1t 4", 330, 110),
    line("not a sample", 340, 125),
  );
  const result = readMurphy(profile, [tasks, boundaries], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises).toMatchObject([
    { type: "items", items: [{ accept: ["apple"] }, { accept: ["lemon"] }] },
    { type: "text", model: "A small village\nUnit 7" },
    { type: "open", sample: "A personal example" },
  ]);
});

it.each([
  [326, 542.6, 767.5],
  [327, 54, 940.3],
  [327, 287.3, 656.3],
  [328, 541.9, 380.6],
  [337, 523.8, 790.6],
])("@req PACK-005 ends a key at the calibrated unreadable heading on page %i", (number, x, y) => {
  const edition: MurphyProfile = {
    ...profile,
    id: "english-4",
    keyFrom: number,
    keyStarts: [x],
    keyPitch: 232.1,
  };
  const answers = page(
    number,
    line("1.1", x, y - 50),
    line("2. apple", x + 10, y - 40),
    line("3. lemon", x + 10, y - 30),
    line("Unreadable label", x, y),
    line("not an answer", x + 10, y + 10),
    line("1.2", x + 232.1, 80),
    line("A small village", x + 242.1, 95),
  );
  const result = readMurphy(edition, [tasks, answers], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [{ accept: ["apple"] }, { accept: ["lemon"] }],
  });
});

it.each([
  ["duplicate", ["1. apple", "1. pear", "2. banana"]],
  ["empty", ["1. apple", "2."]],
])("@req PACK-005 rejects a %s numbered key rather than importing a model", (_kind, answers) => {
  const single: MurphyProfile = { ...profile, badges: [[100]], open: [] };
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. round ___", 125, 110),
    line("2. yellow ___", 125, 120),
  );
  const key = page(
    4,
    line("1.1", 30, 80),
    ...answers.map((answer, index) => line(answer, 40, 100 + index * 15)),
  );
  expect(readMurphy(single, [practice, key], document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
});

it("@req PACK-005 keeps a key continuation with its item across PDF pages", () => {
  const single: MurphyProfile = { ...profile, badges: [[100]], keyStarts: [30, 30], open: [] };
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. round ___", 125, 110),
    line("2. yellow ___", 125, 120),
  );
  const first: PageText = {
    page: 4,
    lines: [line("1.1", 30, 50), line("1. Red apple", 40, 70), line("2. Green", 40, 1060)],
    runs: [run("1. Red apple", 40, 70), run("2. Green", 40, 1060)],
  };
  const second: PageText = { page: 5, lines: [line("pear", 40, 80)], runs: [run("pear", 40, 80)] };
  const result = readMurphy(single, [practice, first, second], { ...document, pages: 5 });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "1", accept: ["Red apple"] },
      { id: "2", accept: ["Green pear"] },
    ],
  });
});

it("@req PACK-005 rejects malformed numbered runs even when joined lines do not expose their numbering", () => {
  const single: MurphyProfile = { ...profile, badges: [[100]], open: [] };
  const practice = page(3, line("Describe it", 125, 90), line("A picture", 125, 110));
  const key: PageText = {
    page: 4,
    lines: [line("1.1", 30, 80), line("joined", 40, 100), line("joined", 40, 120)],
    runs: [run("1. apple", 40, 100), run("1. pear", 40, 120)],
  };
  expect(readMurphy(single, [practice, key], document)).toMatchObject({
    ok: false,
    problems: expect.arrayContaining([{ kind: "key-mismatch", id: "1.1" }]),
  });
});

it("@req PACK-005 uses an explicit manual model for a known printed numbering ambiguity", () => {
  const single: MurphyProfile = { ...profile, badges: [[100]], open: [], manualKeys: ["1.1"] };
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. round ___", 125, 110),
    line("2. yellow ___", 125, 120),
  );
  const key = page(
    4,
    line("1.1", 30, 80),
    line("1. apple", 40, 100),
    line("1. pear", 40, 115),
    line("2. banana", 40, 130),
  );
  const result = readMurphy(single, [practice, key], document);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "text",
    model: "1. apple\n1. pear\n2. banana",
  });
});

it("@req PACK-005 keeps adjacent key-column content out of the preceding exercise", () => {
  const edition: MurphyProfile = {
    ...profile,
    id: "english-4",
    keyFrom: 344,
    keyStarts: [87],
    keyPitch: 232.1,
    badges: [...Array.from({ length: 83 }, () => []), [100, 200]],
    open: [],
  };
  const practice = page(
    169,
    line("Describe", 125, 90),
    line("A place", 125, 110),
    line("Choose", 125, 190),
    line("1. red ___", 125, 210),
    line("2. green ___", 125, 220),
  );
  const answers: PageText = {
    page: 344,
    lines: [
      line("84.1", 87, 80),
      line("A village", 97, 95),
      line("84.2", 319.1, 80),
      line("1. apple", 319.1, 100),
      line("2. pear", 319.1, 115),
      line("1. unrelated", 541.8, 100),
    ],
    runs: [
      run("1. apple", 319.1, 100),
      run("2. pear", 319.1, 115),
      run("1. unrelated", 541.8, 100),
    ],
  };
  const result = readMurphy(edition, [practice, answers], { ...document, pages: 344 });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[83]?.exercises[1]).toMatchObject({
    type: "items",
    items: [
      { id: "1", accept: ["apple"] },
      { id: "2", accept: ["pear"] },
    ],
  });
});

it("@req PACK-005 preserves an indented numeric continuation with its key item", () => {
  const edition: MurphyProfile = {
    ...profile,
    id: "english-4",
    keyFrom: 352,
    keyStarts: [81],
    keyPitch: 232.1,
    badges: [...Array.from({ length: 119 }, () => []), [100]],
    open: [],
  };
  const practice = page(
    241,
    line("Choose", 125, 90),
    line("1. red ___", 125, 110),
    line("2. green ___", 125, 120),
  );
  const answers: PageText = {
    page: 352,
    lines: [
      line("120.1", 313.1, 800),
      line("1. apple", 313.1, 820),
      line("2 details", 328.2, 837.4),
      line("2. pear", 313.1, 855),
    ],
    runs: [run("1. apple", 313.1, 820), run("2 details", 328.2, 837.4), run("2. pear", 313.1, 855)],
  };
  const result = readMurphy(edition, [practice, answers], { ...document, pages: 352 });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[119]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "1", accept: ["apple 2 details"] },
      { id: "2", accept: ["pear"] },
    ],
  });
});

it("@req PACK-005 keeps a page-start continuation left of later item markers", () => {
  const single: MurphyProfile = { ...profile, badges: [[100]], keyStarts: [30, 30], open: [] };
  const practice = page(
    3,
    line("Choose fruit", 125, 90),
    line("1. first ___", 125, 110),
    line("2. second ___", 125, 120),
    line("3. third ___", 125, 130),
  );
  const first: PageText = {
    page: 4,
    lines: [line("1.1", 30, 50), line("1. apple", 40, 70), line("2. green", 40, 1060)],
    runs: [run("1. apple", 40, 70), run("2. green", 40, 1060)],
  };
  const second: PageText = {
    page: 5,
    lines: [line("pear", 20, 80), line("3. plum", 40, 100)],
    runs: [run("pear", 20, 80), run("3. plum", 40, 100)],
  };
  const result = readMurphy(single, [practice, first, second], { ...document, pages: 5 });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  expect(result.pack.units[0]?.exercises[0]).toMatchObject({
    type: "items",
    items: [
      { id: "1", accept: ["apple"] },
      { id: "2", accept: ["green pear"] },
      { id: "3", accept: ["plum"] },
    ],
  });
});

it.each([
  [33, 2, 332, 75, 539.2, 707.3, 844.2],
  [33, 4, 333, 52, 52, 231.2, 100.8],
  [33, 4, 333, 52, 52, 230.2, 183.2],
  [61, 1, 339, 52, 52, 103.9, 921.2],
  [95, 2, 347, 49, 49, 195.4, 164.5],
])(
  "@req PACK-005 keeps a numeric answer at a calibrated position without splitting the key",
  (unit, exercise, keyPage, start, anchor, x, y) => {
    const edition: MurphyProfile = {
      ...profile,
      id: "english-4",
      keyFrom: keyPage,
      keyStarts: [start],
      keyPitch: 232.1,
      badges: [
        ...Array.from({ length: unit - 1 }, () => []),
        Array.from({ length: exercise }, (_, index) => 100 + index * 100),
      ],
      open: [],
      selfCheck: [],
      manualKeys: [],
    };
    const practice = page(
      unit * 2 + 1,
      ...Array.from({ length: exercise }, (_, index) => [
        line("Choose", 125, 90 + index * 100),
        line("1. one ___", 125, 110 + index * 100),
        line("2. two ___", 125, 120 + index * 100),
      ]).flat(),
    );
    const preceding = Array.from({ length: exercise - 1 }, (_, index) => [
      line(`${unit}.${index + 1}`, start, 45 + index * 20),
      line("A complete model", start + 10, 55 + index * 20),
    ]).flat();
    const answers: PageText = {
      page: keyPage,
      lines: [
        ...preceding,
        line(`${unit}.${exercise}`, anchor, y - 40),
        line("1. apple", anchor, y - 15),
        line("2. plum 7 pieces", anchor, y),
      ],
      runs: [run("1. apple", anchor, y - 15), run("2. plum", anchor, y), run("7 pieces", x, y)],
    };
    const result = readMurphy(edition, [practice, answers], { ...document, pages: keyPage });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected a pack");
    expect(result.pack.units[unit - 1]?.exercises[exercise - 1]).toMatchObject({
      type: "items",
      items: [
        { id: "1", accept: ["apple"] },
        { id: "2", accept: ["plum 7 pieces"] },
      ],
    });
  },
);

it("@req PACK-005 pairs all items in the calibrated two-column practice layout", () => {
  const edition: MurphyProfile = {
    ...profile,
    id: "essential-4",
    keyFrom: 284,
    keyStarts: [32],
    keyPitch: 154.8,
    badges: [...Array.from({ length: 102 }, () => []), [100, 200]],
    open: [],
  };
  const left = Array.from({ length: 10 }, (_, index) =>
    run(`${index + 1}. prompt`, 118.48, 230 + index * 10),
  );
  const right = Array.from({ length: 9 }, (_, index) =>
    run(`${index + 11}. prompt`, 428.49, 230 + index * 10),
  );
  const practice: PageText = {
    page: 207,
    lines: [
      line("Describe", 125, 90),
      line("A place", 125, 110),
      line("Choose", 125, 190),
      ...left.map(({ text, x, y }) => line(text, x, y)),
    ],
    runs: [
      ...left,
      ...right,
      run("3 details", 232.73, 250),
      run("4 details", 280.64, 260),
      run("5 details", 631.1, 270),
    ],
  };
  const answers: PageText = {
    page: 284,
    lines: [
      line("103.1", 32, 80),
      line("A place", 42, 95),
      line("103.2", 32, 110),
      ...Array.from({ length: 9 }, (_, index) =>
        line(`${index + 2}. answer ${index + 11}. answer`, 32, 200 + index * 15),
      ),
    ],
    runs: [
      ...Array.from({ length: 9 }, (_, index) => run(`${index + 2}. answer`, 32, 200 + index * 15)),
      ...Array.from({ length: 9 }, (_, index) =>
        run(`${index + 11}. answer`, 104, 200 + index * 15),
      ),
    ],
  };
  const result = readMurphy(edition, [practice, answers], { ...document, pages: 284 });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error("Expected a pack");
  const exercise = result.pack.units[102]?.exercises[1];
  expect(exercise?.type).toBe("items");
  if (exercise?.type !== "items") throw new Error("Expected numbered items");
  expect(exercise.items.map(({ id }) => id)).toEqual(
    Array.from({ length: 18 }, (_, index) => String(index + 2)),
  );
});
