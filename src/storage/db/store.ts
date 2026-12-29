// The store of the learner's data: packs, the attempt log with the cached state of each exercise,
// drafts, settings and the ticks of each day, behind functions that hide IndexedDB from the
// screens. Attempts are only ever added; an attempt and the state derived with it are written in
// one transaction; every function settles when its transaction has committed or not, and rejects
// with a `StorageError`.

import type { Documents, OwnBook } from "../../domain/books/own";
import { demoProgram } from "../../domain/programs";
import { coachBooks, coachDrills } from "../../domain/programs/coach";
import type { Pack } from "../../domain/packs/types";
import { validatePack } from "../../domain/packs/validate";
import {
  compareAttempts,
  DERIVATION,
  deriveCorrectedExercise,
  deriveExercise,
  emptyExerciseState,
  replayCorrectedExercise,
  type Attempt,
  type ExerciseState,
} from "../../domain/progress";
import { notEarlierThan } from "../../domain/study/time";
import { StorageError } from "./errors";
import { openDatabase, transact, type Migration, type Transaction } from "./idb";
import { DATABASE_NAME, INDEXES, MIGRATIONS, STORES } from "./schema";
import { transferredSettings, validateProgress, type ProgressExport } from "./transfer";

/** Answers typed into an exercise and not yet checked; they may change at any time. */
export interface Draft {
  readonly pack: string;
  readonly exercise: string;
  readonly answers: Readonly<Record<string, string>>;
}

/** The settings, as `settings` of contracts/export.schema.json. */
export interface Settings {
  readonly theme: "system" | "light" | "dark";
  readonly activeProgram: string;
  readonly focusTopic: string;
  readonly coachBook: string;
  readonly coachFocus: Readonly<Record<string, string>>;
  readonly coachExempt: Readonly<Record<string, readonly string[]>>;
  /** The zoom of the pages panel, 0.5 to 3, by pack. */
  readonly pageZoom: Readonly<Record<string, number>>;
  /** The pages' share of the Study row from 1024 px, 0.3 to 0.75. */
  readonly studySplit: number;
  /** The collapsed panel of Study; the setting is deleted when neither is. */
  readonly collapsedPanel: "pages" | "exercises";
  /** Device-local storage protection outcome, never transferred. */
  readonly storagePersistence: "granted" | "not-granted";
}

/**
 * The ticks of a day: one property of `days` of contracts/export.schema.json, its key (`day`) and
 * its value (`blocks`).
 */
interface DayRecord {
  readonly day: string;
  readonly blocks: string[];
}

/**
 * The cached state of an exercise and what it was built from: how many attempts and the last of
 * them in time order. A record that does not match the log is rebuilt from it.
 */
export interface DerivedRecord {
  readonly pack: string;
  readonly exercise: string;
  /** `DERIVATION` of the code that built it; a record of another derivation is rebuilt. */
  readonly derivation: number;
  readonly count: number;
  readonly lastId: string;
  readonly lastAt: string;
  readonly state: ExerciseState;
  readonly hasCorrections?: true;
}

export interface LibrarySnapshot {
  readonly packs: unknown[];
  /** A null identity denotes a pack written before installation identities existed. */
  readonly installations: Readonly<Record<string, string | null>>;
}

export interface Store {
  exportProgress(): Promise<ProgressExport>;
  importProgress(data: ProgressExport, useSettings: boolean): Promise<boolean>;
  getOwnBook(): Promise<OwnBook<FileSystemFileHandle> | undefined>;
  putOwnBook(selection: OwnBook<FileSystemFileHandle>): Promise<void>;
  clearOwnBook(): Promise<void>;
  getPackDocuments(pack: string): Promise<Documents<FileSystemFileHandle> | undefined>;
  putOwnPack(pack: Pack, selection: OwnBook<FileSystemFileHandle>): Promise<boolean>;
  /** Every stored pack, as stored: the caller validates each before it uses it. */
  getPacks(): Promise<unknown[]>;
  getLibrarySnapshot(): Promise<LibrarySnapshot>;
  /** Puts the packs, replacing those with the same id, all or none. */
  putPacks(packs: readonly Pack[]): Promise<void>;
  /** Writes demo packs only while the original demo is unchanged, or no own pack exists. */
  putDemoPacks(packs: readonly Pack[], expected?: LibrarySnapshot): Promise<boolean>;
  /** Stores a zoom only while its pack exists, preserving other books' zooms. */
  putPageZoom(pack: string, zoom: number, installation?: string | null): Promise<void>;
  /** Stores a focus only while every program pack exists. */
  putFocusTopic(
    topic: string,
    packs: readonly string[],
    installations?: Readonly<Record<string, string | null>>,
  ): Promise<void>;
  putCoachFocus(pack: string, topic: string, installation?: string | null): Promise<void>;
  /** Removes packs and their progress atomically, only if the expected installations still match. */
  removePacks(
    ids: readonly string[],
    expected?: Readonly<Record<string, string | null>>,
  ): Promise<boolean>;
  /**
   * Adds an attempt to the log and returns the exercise's new state, written with it in the same
   * transaction. An attempt whose `id` is in the log already is refused and nothing changes.
   */
  appendAttempt(attempt: Attempt, installation?: string | null): Promise<ExerciseState>;
  /** Appends a text check and consumes only the draft it judged, in the same transaction. */
  appendTextAttempt(
    attempt: Attempt,
    consume: string | null,
    installation?: string | null,
  ): Promise<{ state: ExerciseState; consumed: boolean; attempt: Attempt }>;
  /** The attempts of an exercise in time order. */
  getAttempts(pack: string, exercise: string): Promise<Attempt[]>;
  /** Reads the log and draft together, before or after a concurrent check. */
  getExerciseWork(
    pack: string,
    exercise: string,
  ): Promise<{ attempts: Attempt[]; draft: Draft | undefined }>;
  /** The state of an exercise; a cached state that is missing or stale is rebuilt and kept. */
  getExerciseState(pack: string, exercise: string): Promise<ExerciseState>;
  /**
   * The states of the `exercises` of `pack`, in their order, read in one transaction as
   * `getExerciseState` reads one: opening a unit or a list of books costs one transaction, not one
   * for each exercise.
   */
  getExerciseStates(pack: string, exercises: readonly string[]): Promise<ExerciseState[]>;
  getDraft(pack: string, exercise: string): Promise<Draft | undefined>;
  putDraft(draft: Draft, installation?: string | null): Promise<void>;
  deleteDraft(pack: string, exercise: string): Promise<void>;
  getSetting<K extends keyof Settings>(name: K): Promise<Settings[K] | undefined>;
  putSetting<K extends keyof Settings>(name: K, value: Settings[K]): Promise<void>;
  /** Removes a setting, as a file exported afterwards does not name it. */
  deleteSetting(name: keyof Settings): Promise<void>;
  /** The daily blocks ticked on `day` (`YYYY-MM-DD`, the device's day); none for a day not stored. */
  getDayTicks(day: string): Promise<string[]>;
  /** Replaces the blocks ticked on `day`. */
  putDayTicks(day: string, blocks: readonly string[]): Promise<void>;
  /** Changes one block against the latest stored day and returns the committed ticks. */
  setDayTick(day: string, block: string, checked: boolean): Promise<string[]>;
  /**
   * Calls `listener` when another tab of the app has written; returns a function that stops it.
   * Only with the option `channel` and where the browser has `BroadcastChannel`.
   */
  onOtherTabWrite(listener: () => void): () => void;
  close(): void;
}

export interface StoreOptions {
  /** Default: the page's `indexedDB`. */
  readonly factory?: IDBFactory | undefined;
  /** Default: `english-drill-book`. */
  readonly name?: string;
  /** For the tests of migrations only: the app always opens the schema it was built with. */
  readonly migrations?: readonly (Migration | undefined)[];
  /** Another tab opened the database with a newer version; this store is closed. */
  readonly onVersionChange?: () => void;
  /**
   * The browser closed the connection (the site's data was cleared, or the disk failed): this
   * store refuses everything from now on, and a store opened again may work.
   */
  readonly onClose?: () => void;
  /** The `BroadcastChannel` that tells other tabs of each write. */
  readonly channel?: string;
}

/** The page's `indexedDB`; reading it throws in some browsers that refuse the site storage. */
function pageFactory(): IDBFactory | undefined {
  try {
    return typeof indexedDB === "undefined" ? undefined : indexedDB;
  } catch {
    return undefined;
  }
}

type Key = [pack: string, exercise: string];

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.keys(a);
  const right = Object.keys(b);
  return (
    left.length === right.length &&
    left.every(
      (key) =>
        Object.hasOwn(b, key) &&
        sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  );
}

/**
 * Calls `done` with the state of the exercise in `key`, from its cached record when that matches
 * the log and rebuilt from the log otherwise. With `appended`, the attempt just added in this
 * transaction, the state is brought up to date with it and written back.
 */
function currentState(
  tx: Transaction,
  key: Key,
  appended: Attempt | undefined,
  done: (state: ExerciseState) => void,
): void {
  const log = tx.store(STORES.attempts);
  const derived = tx.store(STORES.derived);
  const keep = (count: number, last: Attempt, state: ExerciseState, hasCorrections = false) => {
    const [pack, exercise] = key;
    const record: DerivedRecord = {
      pack,
      exercise,
      count,
      lastId: last.id,
      lastAt: last.at,
      derivation: DERIVATION,
      state,
      ...(hasCorrections && { hasCorrections: true as const }),
    };
    derived.put(record);
    done(state);
  };
  const rebuild = () =>
    tx.after(log.index(INDEXES.exercise).getAll(key) as IDBRequest<Attempt[]>, (attempts) => {
      const sorted = attempts.toSorted(compareAttempts);
      const last = sorted.at(-1);
      if (last === undefined) return done(emptyExerciseState);
      if (!sorted.some(isCorrection)) return keep(sorted.length, last, deriveExercise(sorted));
      tx.after(tx.store(STORES.packs).get(key[0]), (stored: unknown) => {
        const validation = validatePack(stored);
        const exercise = validation.ok
          ? validation.pack.units.flatMap((unit) => unit.exercises).find(({ id }) => id === key[1])
          : undefined;
        if (!validation.ok && appended === undefined) return done(deriveExercise(sorted));
        if (appended !== undefined && isCorrection(appended)) {
          if (
            exercise?.type !== "items" ||
            !exercise.items.some(({ id }) => id === appended.correction?.item)
          ) {
            throw new StorageError("failed");
          }
        }
        if (
          exercise?.type === "items" &&
          appended !== undefined &&
          (appended.action === "check" || appended.action === "override")
        ) {
          const index = sorted.findIndex(({ id }) => id === appended.id);
          const prefix = sorted.slice(0, index + 1);
          if (prefix.some(isCorrection)) {
            const projected = deriveCorrectedExercise(exercise, prefix, appended.id);
            const checkId = appended.action === "check" ? appended.id : appended.corrects;
            const complete =
              checkId === undefined ? false : (projected.checks[checkId]?.complete ?? false);
            // The record is still uncommitted; persist its verdict against this transaction's key.
            const normalized = { ...appended, complete };
            sorted[index] = normalized;
            log.put(normalized);
          }
        }
        if (exercise?.type === "items" && appended !== undefined && isCorrection(appended)) {
          const index = sorted.findIndex(({ id }) => id === appended.id);
          const { completionEvidence: _ignored, ...withoutEvidence } = appended;
          sorted[index] = withoutEvidence;
          const { evidence } = replayCorrectedExercise(
            exercise,
            sorted.slice(0, index + 1),
            appended.id,
          );
          const normalized = Object.keys(evidence).length
            ? { ...withoutEvidence, completionEvidence: evidence }
            : withoutEvidence;
          sorted[index] = normalized;
          log.put(normalized);
        }
        const state =
          exercise?.type === "items"
            ? deriveCorrectedExercise(exercise, sorted)
            : deriveExercise(sorted);
        keep(sorted.length, last, state, true);
      });
    });

  tx.after(derived.get(key) as IDBRequest<DerivedRecord | undefined>, (record) => {
    tx.after(log.index(INDEXES.exercise).count(key), (count) => {
      const before = appended === undefined ? count : count - 1;
      if (record === undefined || record.derivation !== DERIVATION || record.count !== before) {
        rebuild();
        return;
      }
      tx.after(log.get(record.lastId) as IDBRequest<Attempt | undefined>, (last) => {
        const matches = last?.pack === key[0] && last.exercise === key[1];
        if (!matches) rebuild();
        else if (appended === undefined) done(record.state);
        else if (
          !record.hasCorrections &&
          !isCorrection(appended) &&
          compareAttempts({ at: record.lastAt, id: record.lastId }, appended) < 0
        ) {
          keep(count, appended, deriveExercise([appended], record.state));
        } else rebuild();
      });
    });
  });
}

const isCorrection = (attempt: Attempt) => attempt.action === "key-correction";

/** Opens the database, upgrading it if it is older, and returns the store. */
export async function openStore(options: StoreOptions = {}): Promise<Store> {
  let replaced = false;
  let closed = false;
  const markClosed = () => {
    if (closed) return;
    closed = true;
    channel?.close();
    options.onClose?.();
  };
  const database = await openDatabase({
    factory: "factory" in options ? options.factory : pageFactory(),
    name: options.name ?? DATABASE_NAME,
    version: (options.migrations ?? MIGRATIONS).length - 1,
    migrations: options.migrations ?? MIGRATIONS,
    onVersionChange: () => {
      replaced = true;
      options.onVersionChange?.();
    },
    onClose: () => markClosed(),
  });
  const channel =
    options.channel !== undefined && typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(options.channel)
      : undefined;

  function run<T>(
    stores: readonly string[],
    mode: IDBTransactionMode,
    body: (tx: Transaction) => () => T,
  ): Promise<T> {
    if (replaced) return Promise.reject(new StorageError("newer-version"));
    if (closed) return Promise.reject(new StorageError("failed", { connectionClosed: true }));
    return transact(database, stores, mode, body).catch((error: unknown) => {
      if (error instanceof StorageError && error.connectionClosed) markClosed();
      throw error;
    });
  }

  async function write<T>(
    stores: readonly string[],
    body: (tx: Transaction) => () => T,
  ): Promise<T> {
    const result = await run(stores, "readwrite", body);
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a BroadcastChannel has no target origin: it reaches only this origin.
    channel?.postMessage("written");
    return result;
  }

  const getOne = <T>(store: string, key: IDBValidKey) =>
    run([store], "readonly", (tx) => {
      let value: T | undefined;
      tx.after(tx.store(store).get(key) as IDBRequest<T | undefined>, (found) => {
        value = found;
      });
      return () => value;
    });

  // Internal metadata, kept only while its pack exists. A reinstall gets a different identity so
  // delayed writes from an earlier tab cannot affect it. It is not an exported learner setting.
  const installationKey = "packInstallations";
  type InstallationRecord = { value: Record<string, string> } | undefined;
  const installations = (tx: Transaction, done: (value: Record<string, string>) => void) =>
    tx.after(
      tx.store(STORES.settings).get(installationKey) as IDBRequest<InstallationRecord>,
      (record) => done(record?.value ?? {}),
    );
  function checkInstallation(
    tx: Transaction,
    pack: string,
    expected: string | null | undefined,
    done: (matches: boolean) => void,
  ) {
    tx.after(tx.store(STORES.packs).getKey(pack), (key) => {
      if (key === undefined) return done(false);
      if (expected === undefined) return done(true);
      installations(tx, (ids) => done((ids[pack] ?? null) === expected));
    });
  }
  function install(
    tx: Transaction,
    packs: readonly Pack[],
    stored: readonly unknown[],
    ids: Record<string, string>,
  ) {
    const existing = new Set(
      stored.map((item) =>
        typeof item === "object" && item !== null && "id" in item ? item.id : undefined,
      ),
    );
    if (packs.some(({ id }) => id === coachDrills) && !existing.has(coachDrills)) {
      tx.after(tx.store(STORES.settings).get("coachExempt"), (record) => {
        if (record !== undefined) return;
        const exempt: Record<string, string[]> = {};
        let pending = 1;
        const finish = () => {
          if (--pending === 0)
            tx.store(STORES.settings).put({ name: "coachExempt", value: exempt });
        };
        for (const item of stored) {
          const result = validatePack(item);
          if (!result.ok || !coachBooks.some((id) => id === result.pack.id)) continue;
          const pack = result.pack;
          exempt[pack.id] = [];
          for (const unit of pack.units) {
            if (unit.exercises.length === 0) continue;
            let remaining = unit.exercises.length;
            let complete = true;
            for (const exercise of unit.exercises) {
              pending++;
              currentState(tx, [pack.id, exercise.id], undefined, (state) => {
                complete &&= state.done;
                if (--remaining === 0 && complete) exempt[pack.id]!.push(unit.id);
                finish();
              });
            }
          }
        }
        finish();
      });
    }
    const next = { ...ids };
    for (const pack of packs) {
      if (!existing.has(pack.id)) next[pack.id] = crypto.randomUUID();
      else {
        // Replacing the pack can change the key even if the exercise IDs stayed the same.
        const range = IDBKeyRange.bound([pack.id], [pack.id, []]);
        tx.after(tx.store(STORES.derived).openCursor(range), (cursor) => {
          if (cursor === null) return;
          if ((cursor.value as DerivedRecord).hasCorrections) cursor.delete();
          cursor.continue();
        });
      }
      tx.store(STORES.packs).put(pack);
    }
    if (Object.keys(next).length)
      tx.store(STORES.settings).put({ name: installationKey, value: next });
  }

  function append(
    attempt: Attempt,
    installation: string | null | undefined,
    consume?: string | null,
  ) {
    const stores: string[] = [STORES.packs, STORES.settings, STORES.attempts, STORES.derived];
    if (consume !== undefined) stores.push(STORES.drafts);
    return write(stores, (tx) => {
      let state: ExerciseState = emptyExerciseState;
      let consumed = false;
      let keptAttempt = attempt;
      const key: Key = [attempt.pack, attempt.exercise];
      const add = () => {
        tx.after(tx.store(STORES.attempts).add(keptAttempt), () =>
          currentState(tx, key, keptAttempt, (next) => {
            state = next;
            if (consume === undefined || consume === null) return;
            const drafts = tx.store(STORES.drafts);
            tx.after(drafts.get(key) as IDBRequest<Draft | undefined>, (draft) => {
              if (draft !== undefined && draft.answers["text"] !== consume) return;
              if (state.items["text"]?.check === keptAttempt.id) {
                if (draft !== undefined) drafts.delete(key);
                consumed = true;
              } else if (draft === undefined) {
                drafts.put({
                  pack: attempt.pack,
                  exercise: attempt.exercise,
                  answers: { text: consume },
                });
              }
            });
          }),
        );
      };
      checkInstallation(tx, attempt.pack, installation, (matches) => {
        if (!matches) throw new StorageError("failed");
        if (consume === undefined) return add();
        currentState(tx, key, undefined, (before) => {
          const previous = before.items["text"]?.check;
          const floor = previous === undefined ? undefined : before.checks[previous]?.at;
          if (floor !== undefined) {
            const at = notEarlierThan(attempt.at, floor);
            // A time beyond year 9999 cannot be exported; then the draft stays instead.
            if (at.length <= 24) keptAttempt = { ...attempt, at };
          }
          add();
        });
      });
      return () => ({ state, consumed, attempt: keptAttempt });
    });
  }

  return {
    exportProgress: () =>
      run([STORES.attempts, STORES.days, STORES.settings], "readonly", (tx) => {
        let attempts: Attempt[] = [];
        let days: DayRecord[] = [];
        const settings: [string, unknown][] = [];
        tx.after(tx.store(STORES.attempts).getAll() as IDBRequest<Attempt[]>, (value) => {
          attempts = value;
        });
        tx.after(tx.store(STORES.days).getAll() as IDBRequest<DayRecord[]>, (value) => {
          days = value;
        });
        for (const name of transferredSettings) {
          tx.after(
            tx.store(STORES.settings).get(name) as IDBRequest<{ value: unknown } | undefined>,
            (record) => {
              if (record !== undefined) settings.push([name, record.value]);
            },
          );
        }
        return () => ({
          kind: "export" as const,
          formatVersion: 1 as const,
          exportedAt: new Date().toISOString(),
          attempts,
          days: Object.fromEntries(days.map(({ day, blocks }) => [day, blocks])),
          settings: Object.fromEntries(settings),
        });
      }),

    importProgress: async (data, useSettings) => {
      const validated = await validateProgress(data);
      const committedChanges = await run(
        [STORES.attempts, STORES.derived, STORES.days, STORES.settings],
        "readwrite",
        (tx) => {
          let changed = false;
          const attempts = tx.store(STORES.attempts);
          const seen = new Set<string>();
          for (const attempt of validated.attempts) {
            if (seen.has(attempt.id)) continue;
            seen.add(attempt.id);
            tx.after(attempts.getKey(attempt.id), (key) => {
              if (key !== undefined) return;
              attempts.add(attempt);
              tx.store(STORES.derived).delete([attempt.pack, attempt.exercise]);
              changed = true;
            });
          }
          const days = tx.store(STORES.days);
          for (const [day, blocks] of Object.entries(validated.days)) {
            tx.after(days.get(day) as IDBRequest<DayRecord | undefined>, (record) => {
              const union = [...new Set([...(record?.blocks ?? []), ...blocks])];
              if (record !== undefined && union.length === record.blocks.length) return;
              if (record === undefined && union.length === 0) return;
              days.put({ day, blocks: union } satisfies DayRecord);
              changed = true;
            });
          }
          if (useSettings && validated.settings !== undefined) {
            const settings = tx.store(STORES.settings);
            for (const name of transferredSettings) {
              if (!Object.hasOwn(validated.settings, name)) continue;
              const value = validated.settings[name];
              tx.after(
                settings.get(name) as IDBRequest<{ value: unknown } | undefined>,
                (record) => {
                  if (record !== undefined && sameValue(record.value, value)) return;
                  settings.put({ name, value });
                  changed = true;
                },
              );
            }
          }
          return () => changed;
        },
      );
      if (committedChanges) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel reaches only this origin.
        channel?.postMessage("written");
      }
      return committedChanges;
    },
    getOwnBook: () => getOne<OwnBook<FileSystemFileHandle>>(STORES.ownBook, "selection"),
    putOwnBook: (selection) =>
      write([STORES.ownBook], (tx) => {
        tx.store(STORES.ownBook).put(selection, "selection");
        return () => undefined;
      }),
    clearOwnBook: () =>
      write([STORES.ownBook], (tx) => {
        tx.store(STORES.ownBook).delete("selection");
        return () => undefined;
      }),
    getPackDocuments: (pack) =>
      getOne<Documents<FileSystemFileHandle>>(STORES.ownBook, ["pack", pack]),
    putOwnPack: (pack, selection) =>
      write(
        [STORES.packs, STORES.settings, STORES.ownBook, STORES.derived, STORES.attempts],
        (tx) => {
          let installed = false;
          const own = tx.store(STORES.ownBook);
          tx.after(
            own.get("selection") as IDBRequest<OwnBook<FileSystemFileHandle> | undefined>,
            (current) => {
              if (!current || current.edition !== selection.edition) return;
              const roles = Object.keys(
                selection.documents,
              ) as (keyof Documents<FileSystemFileHandle>)[];
              if (
                roles.length !== Object.keys(current.documents).length ||
                roles.some((role) => !current.documents[role] || !selection.documents[role])
              )
                return;
              let outcome: { matches: boolean } | { error: unknown } | undefined;
              Promise.all(
                roles.map((role) =>
                  current.documents[role]!.isSameEntry(selection.documents[role]!),
                ),
              ).then(
                (matches) => {
                  outcome = { matches: matches.every(Boolean) };
                },
                (error: unknown) => {
                  outcome = { error };
                },
              );
              // IndexedDB must keep this transaction active until the handle comparisons settle.
              const finish = () => {
                tx.after(own.getKey("selection"), () => {
                  if (outcome === undefined) return finish();
                  if ("error" in outcome) throw outcome.error;
                  if (!outcome.matches) return;
                  own.put(selection.documents, ["pack", pack.id]);
                  tx.after(tx.store(STORES.packs).getAll(), (stored) =>
                    installations(tx, (ids) => install(tx, [pack], stored, ids)),
                  );
                  installed = true;
                });
              };
              finish();
            },
          );
          return () => installed;
        },
      ),
    getLibrarySnapshot: () =>
      run([STORES.packs, STORES.settings], "readonly", (tx) => {
        let packs: unknown[] = [];
        let ids: Record<string, string> = {};
        tx.after(tx.store(STORES.packs).getAll(), (found) => {
          packs = found;
        });
        installations(tx, (found) => {
          ids = found;
        });
        return () => ({
          packs,
          installations: Object.fromEntries(
            packs.flatMap((item) =>
              typeof item === "object" &&
              item !== null &&
              "id" in item &&
              typeof item.id === "string"
                ? [[item.id, ids[item.id] ?? null]]
                : [],
            ),
          ),
        });
      }),
    getPacks: () =>
      run([STORES.packs], "readonly", (tx) => {
        let packs: unknown[] = [];
        tx.after(tx.store(STORES.packs).getAll(), (found) => {
          packs = found;
        });
        return () => packs;
      }),

    putPacks: (packs) =>
      write([STORES.packs, STORES.settings, STORES.derived, STORES.attempts], (tx) => {
        tx.after(tx.store(STORES.packs).getAll(), (stored) =>
          installations(tx, (ids) => install(tx, packs, stored, ids)),
        );
        return () => undefined;
      }),

    putDemoPacks: (packs, expected) =>
      write([STORES.packs, STORES.settings, STORES.derived, STORES.attempts], (tx) => {
        let written = false;
        const demoIds = new Set(packs.map(({ id }) => id));
        tx.after(tx.store(STORES.packs).getAll() as IDBRequest<unknown[]>, (stored) => {
          installations(tx, (ids) => {
            const demo = stored.filter(
              (item) =>
                typeof item === "object" &&
                item !== null &&
                "id" in item &&
                typeof item.id === "string" &&
                demoIds.has(item.id),
            );
            const allowed =
              expected === undefined
                ? stored.length === demo.length
                : JSON.stringify(demo) === JSON.stringify(expected.packs) &&
                  demo.every((item) => {
                    const id = (item as { id: string }).id;
                    return (ids[id] ?? null) === expected.installations[id];
                  });
            if (!allowed) return;
            install(tx, packs, stored, ids);
            written = true;
          });
        });
        return () => written;
      }),

    putPageZoom: (pack, zoom, installation) =>
      write([STORES.packs, STORES.settings], (tx) => {
        checkInstallation(tx, pack, installation, (matches) => {
          if (!matches) return;
          const settings = tx.store(STORES.settings);
          tx.after(
            settings.get("pageZoom") as IDBRequest<{ value: Record<string, number> } | undefined>,
            (record) => {
              settings.put({ name: "pageZoom", value: { ...record?.value, [pack]: zoom } });
            },
          );
        });
        return () => undefined;
      }),

    putCoachFocus: (pack, topic, installation) =>
      write([STORES.packs, STORES.settings], (tx) => {
        checkInstallation(tx, pack, installation, (matches) => {
          if (!matches) throw new StorageError("failed");
          const settings = tx.store(STORES.settings);
          tx.after(
            settings.get("coachFocus") as IDBRequest<{ value: Record<string, string> } | undefined>,
            (record) => {
              settings.put({ name: "coachFocus", value: { ...record?.value, [pack]: topic } });
            },
          );
        });
        return () => undefined;
      }),

    putFocusTopic: (topic, packs, expected) =>
      write([STORES.packs, STORES.settings], (tx) => {
        let found = 0;
        let checked = 0;
        for (const pack of packs)
          checkInstallation(
            tx,
            pack,
            expected === undefined ? undefined : (expected[pack] ?? null),
            (matches) => {
              if (matches) found++;
              if (++checked === packs.length) {
                if (found !== packs.length) throw new StorageError("failed");
                tx.store(STORES.settings).put({ name: "focusTopic", value: topic });
              }
            },
          );
        return () => undefined;
      }),

    removePacks: (ids, expected) =>
      write(
        [
          STORES.packs,
          STORES.attempts,
          STORES.derived,
          STORES.drafts,
          STORES.settings,
          STORES.ownBook,
        ],
        (tx) => {
          let removed = false;
          const remove = () => {
            removed = true;
            for (const id of ids) {
              const range = IDBKeyRange.bound([id], [id, []]);
              tx.store(STORES.packs).delete(id);
              tx.store(STORES.ownBook).delete(["pack", id]);
              const cursor = tx.store(STORES.attempts).index(INDEXES.exercise).openKeyCursor(range);
              cursor.addEventListener("success", () => {
                const row = cursor.result;
                if (row !== null) {
                  tx.store(STORES.attempts).delete(row.primaryKey);
                  row.continue();
                }
              });
              tx.store(STORES.derived).delete(range);
              tx.store(STORES.drafts).delete(range);
            }
            const settings = tx.store(STORES.settings);
            tx.after(
              settings.get("coachExempt") as IDBRequest<
                { value: Record<string, string[]> } | undefined
              >,
              (record) => {
                if (!record) return;
                const next = { ...record.value };
                for (const id of ids) delete next[id];
                if (ids.includes(coachDrills)) settings.delete("coachExempt");
                else settings.put({ name: "coachExempt", value: next });
              },
            );
            installations(tx, (current) => {
              const next = { ...current };
              for (const id of ids) delete next[id];
              if (Object.keys(next).length) settings.put({ name: installationKey, value: next });
              else settings.delete(installationKey);
            });
            if (
              demoProgram.topics.some(
                ({ lead, supplements }) =>
                  ids.includes(lead.pack) || supplements.some(({ pack }) => ids.includes(pack)),
              )
            ) {
              settings.delete("focusTopic");
            }
            tx.after(
              settings.get("pageZoom") as IDBRequest<
                { name: "pageZoom"; value: Record<string, number> } | undefined
              >,
              (record) => {
                if (record === undefined) return;
                const value = { ...record.value };
                for (const id of ids) delete value[id];
                if (Object.keys(value).length === 0) settings.delete("pageZoom");
                else settings.put({ name: "pageZoom", value });
              },
            );
          };
          if (expected === undefined) remove();
          else {
            tx.after(tx.store(STORES.packs).getAllKeys(), (keys) => {
              installations(tx, (current) => {
                const present = new Set(keys);
                const same = ids.every(
                  (id) =>
                    present.has(id) === Object.hasOwn(expected, id) &&
                    (!present.has(id) || (current[id] ?? null) === expected[id]),
                );
                if (same && ids.some((id) => present.has(id))) remove();
              });
            });
          }
          return () => removed;
        },
      ),

    appendAttempt: async (attempt, installation) => (await append(attempt, installation)).state,
    appendTextAttempt: (attempt, consume, installation) => append(attempt, installation, consume),

    getAttempts: (pack, exercise) =>
      run([STORES.attempts], "readonly", (tx) => {
        let attempts: Attempt[] = [];
        const index = tx.store(STORES.attempts).index(INDEXES.exercise);
        tx.after(index.getAll([pack, exercise]) as IDBRequest<Attempt[]>, (found) => {
          attempts = found.toSorted(compareAttempts);
        });
        return () => attempts;
      }),

    getExerciseWork: (pack, exercise) =>
      run([STORES.attempts, STORES.drafts], "readonly", (tx) => {
        let attempts: Attempt[] = [];
        let draft: Draft | undefined;
        const key = [pack, exercise];
        const index = tx.store(STORES.attempts).index(INDEXES.exercise);
        tx.after(index.getAll(key) as IDBRequest<Attempt[]>, (found) => {
          attempts = found.toSorted(compareAttempts);
        });
        tx.after(tx.store(STORES.drafts).get(key) as IDBRequest<Draft | undefined>, (found) => {
          draft = found;
        });
        return () => ({ attempts, draft });
      }),

    // Read and write: a record that does not match the log is written again.
    getExerciseState: (pack, exercise) =>
      run([STORES.attempts, STORES.derived, STORES.packs], "readwrite", (tx) => {
        let state: ExerciseState = emptyExerciseState;
        currentState(tx, [pack, exercise], undefined, (next) => {
          state = next;
        });
        return () => state;
      }),

    getExerciseStates: (pack, exercises) =>
      run([STORES.attempts, STORES.derived, STORES.packs], "readwrite", (tx) => {
        const states: ExerciseState[] = exercises.map(() => emptyExerciseState);
        exercises.forEach((exercise, index) =>
          currentState(tx, [pack, exercise], undefined, (next) => {
            states[index] = next;
          }),
        );
        return () => states;
      }),

    getDraft: (pack, exercise) => getOne<Draft>(STORES.drafts, [pack, exercise]),

    putDraft: (draft, installation) =>
      write([STORES.packs, STORES.settings, STORES.drafts], (tx) => {
        checkInstallation(tx, draft.pack, installation, (matches) => {
          if (matches) tx.store(STORES.drafts).put(draft);
        });
        return () => undefined;
      }),

    deleteDraft: (pack, exercise) =>
      write([STORES.drafts], (tx) => {
        tx.store(STORES.drafts).delete([pack, exercise]);
        return () => undefined;
      }),

    getSetting: async <K extends keyof Settings>(name: K) =>
      (await getOne<{ name: K; value: Settings[K] }>(STORES.settings, name))?.value,

    putSetting: (name, value) =>
      write([STORES.settings], (tx) => {
        tx.store(STORES.settings).put({ name, value });
        return () => undefined;
      }),

    deleteSetting: (name) =>
      write([STORES.settings], (tx) => {
        tx.store(STORES.settings).delete(name);
        return () => undefined;
      }),

    getDayTicks: async (day) => (await getOne<DayRecord>(STORES.days, day))?.blocks ?? [],

    putDayTicks: (day, blocks) =>
      write([STORES.days], (tx) => {
        tx.store(STORES.days).put({ day, blocks: [...blocks] } satisfies DayRecord);
        return () => undefined;
      }),

    setDayTick: (day, block, checked) =>
      write([STORES.days], (tx) => {
        let blocks: string[] = [];
        const days = tx.store(STORES.days);
        tx.after(days.get(day) as IDBRequest<DayRecord | undefined>, (record) => {
          const current = record?.blocks ?? [];
          const present = current.includes(block);
          blocks =
            present === checked
              ? current
              : checked
                ? [...current, block]
                : current.filter((id) => id !== block);
          if (blocks !== current && (record !== undefined || blocks.length > 0)) {
            days.put({ day, blocks } satisfies DayRecord);
          }
        });
        return () => blocks;
      }),

    onOtherTabWrite(listener) {
      if (channel === undefined) return () => undefined;
      const controller = new AbortController();
      channel.addEventListener("message", () => listener(), { signal: controller.signal });
      return () => controller.abort();
    },

    close() {
      channel?.close();
      database.close();
    },
  };
}
