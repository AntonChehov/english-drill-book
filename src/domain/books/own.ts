export const editions = [
  {
    id: "essential-4",
    title: "Essential Grammar in Use (4-е издание)",
    author: "Raymond Murphy",
    roles: ["book"],
    level: "Базовый уровень",
  },
  {
    id: "english-4",
    title: "English Grammar in Use (4-е издание)",
    author: "Raymond Murphy",
    roles: ["book"],
    level: "Средний уровень",
  },
  {
    id: "golitsynsky-9",
    title: "Грамматика. Сборник упражнений (9-е издание)",
    author: "Ю. Б. Голицынский",
    roles: ["exercises", "keys"],
    level: undefined,
  },
] as const;

export type EditionId = (typeof editions)[number]["id"];
export type DocumentRole = "book" | "exercises" | "keys";
export type Documents<T> = Partial<Record<DocumentRole, T>>;
export interface OwnBook<T> {
  readonly edition: EditionId;
  readonly documents: Documents<T>;
}

export function missingRoles<T>(
  edition: EditionId,
  documents: Documents<T>,
): readonly DocumentRole[] {
  return editions.find((item) => item.id === edition)!.roles.filter((role) => !documents[role]);
}
