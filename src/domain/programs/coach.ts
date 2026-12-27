import levels from "./coach-data/coach-levels.json";
import map from "./coach-data/coach-map.json";
import weakMap from "./coach-data/coach-weak-map.json";
import { currentLevel, topicProgress } from "./progress";
import type { Topic } from "./types";

export const coachBooks = ["essential-4", "english-4"] as const;
export const coachDrills = "golitsynsky-9";
type CoachBook = (typeof coachBooks)[number];
type Rows = Readonly<Record<string, readonly string[]>>;

const scale = ["A1", "A2", "B1", "B2"] as const;
const totals = scale.map((level) =>
  coachBooks.reduce(
    (total, book) => total + levels[book].filter((value) => value === level).length,
    0,
  ),
);

export const coachTarget = { from: "A2", to: "B2" } as const;

export function coachGoal(
  editions: readonly {
    book: { id: string };
    rows: readonly { unit: { id: string }; progress: { lead: { done: number; total: number } } }[];
  }[],
) {
  const passed = scale.map(() => 0);
  for (const { book, rows } of editions) {
    const assignments = levels[book.id as CoachBook];
    if (!assignments) continue;
    for (const {
      unit,
      progress: { lead },
    } of rows) {
      const index = scale.findIndex((level) => level === assignments[Number(unit.id) - 1]);
      if (index !== -1 && lead.total > 0 && lead.done === lead.total) passed[index]!++;
    }
  }
  const shares = scale.map((level, index) => ({
    level,
    passed: passed[index]!,
    total: totals[index]!,
    share: passed[index]! / totals[index]!,
  }));
  let level = currentLevel(shares, 0.9, 0.5);
  if (level.index === scale.length - 1 && shares.some((share) => share.passed < share.total)) {
    level = { index: scale.length - 2, plus: true };
  }
  return { shares, level };
}

export function coachTopics(
  book: {
    id: string;
    units: readonly { id: string; title: string; exercises: readonly string[] }[];
  },
  drills: { units: readonly { id: string; exercises: readonly string[] }[] } | undefined,
  isDone: (pack: string, exercise: string) => boolean,
  exempt: readonly string[],
) {
  const rows: Rows = {
    ...(map[book.id as CoachBook] as Rows),
    ...(weakMap[book.id as CoachBook] as Rows),
  };
  const weak: Rows = weakMap[book.id as CoachBook] as Rows;
  const units = new Map(
    drills?.units.flatMap((unit) => unit.exercises.map((id) => [id, unit.id] as const)) ?? [],
  );
  return book.units.map((unit) => {
    const links = [...new Set(rows[unit.id] ?? [])].flatMap((exercise) => {
      const drillUnit = units.get(exercise);
      return drillUnit === undefined ? [] : [{ pack: coachDrills, exercise, unit: drillUnit }];
    });
    const topic: Topic = {
      id: unit.id,
      title: unit.title,
      level: levels[book.id as CoachBook]?.[Number(unit.id) - 1] ?? "",
      lead: { pack: book.id, unit: unit.id },
      supplements: links,
    };
    const waived = exempt.includes(unit.id);
    const progress = topicProgress(topic, unit.exercises, isDone, waived ? 0 : 2);
    return {
      topic,
      unit,
      links,
      progress,
      weak: unit.id in (weak ?? {}),
      needsBook: drills === undefined,
      waived:
        progress.passed && (rows[unit.id]?.length ?? 0) > 0 && (drills === undefined || waived),
    };
  });
}
