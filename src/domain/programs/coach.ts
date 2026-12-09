import map from "./coach-data/coach-map.json";
import weakMap from "./coach-data/coach-weak-map.json";
import { topicProgress } from "./progress";
import type { Topic } from "./types";

export const coachBooks = ["essential-4", "english-4"] as const;
export const coachDrills = "golitsynsky-9";
type CoachBook = (typeof coachBooks)[number];
type Rows = Readonly<Record<string, readonly string[]>>;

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
      level: "",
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
