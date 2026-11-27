# Design

## Context

- The demo's state is module refs in `src/ui/demo/state.ts`; `check.ts` reads stored packs through `keptDemo` and re-reads a stale demo. `DemoBooks`, `TopicsView`, `useDemoProgram` and Study each subscribe to `onStoredDataChange` and check on their own.
- Adding the demo is in `DemoBooks.vue` and in `useUnit` (`addDemoAndOpen`).
- The store has no delete. Packs, attempts (index `exercise`, keyed `[packId, …]`), derived state, drafts and settings live in IndexedDB; a write broadcasts to other tabs.

## Goals / Non-Goals

**Goals:** PACK-007, PROG-013, PROG-008 and PROD-002 without its own-book action.

**Non-Goals:** adding an own book and storing its document; choosing a program; done states in the store.

## Decisions

### D1 A Pinia setup store

`useLibrary` in `src/ui/library/library.ts`:

- state: `status` (`loading` | `ready` | `failed`), `books` (`id`, `title`, `units`, `demo`), `unreadable` (ids), `readFailure`, `adding` (`idle` | `reading` | `failed`);
- getters: `demoBooks`, `ownBooks`, `program` (the demo program while the demo is stored, else none), `demoOffered` (no own book and no demo);
- actions: `load`, `add(packs)`, `addDemo({ quietly })`, `removeDemo`.

Rejected: more module refs (the duplication stays, tests share state between files); a hand-written provide/inject store (Pinia's devtools, test isolation and reactivity rules for free); an options store (setup stores type with plain TypeScript).

### D2 Loaded once, centrally

`main.ts` installs Pinia. `App.vue` calls `load` on mount and subscribes to `onStoredDataChange` once. `load`:

- finds the demo through `keptDemo`; a stale demo is read again by `addDemo({ quietly: true })`;
- validates other packs with `validatePack`, imported lazily so the first screen stays light;
- lists a pack that fails as unreadable, its card saying «Книгу не удалось прочитать» (PROD-011);
- shares one promise between concurrent calls.

### D3 `add(packs)`

`add` stores validated packs and updates `books`. `addDemo` fetches and reads the demo and calls `add`. The documents argument comes with `add-own-book`, together with its store and migration.

### D4 `Store.removePacks(ids)`

One `readwrite` transaction over `packs`, `attempts` (index `exercise`, range `[id]` to `[id, []]`), `derived`, `drafts` and `settings` (`focusTopic` when its program's books go, and the ids' entries of `pageZoom`); one broadcast after commit.

DATA-002 keeps attempts from being deleted by normal use; removing the demo is an explicit destructive act behind a confirmation, so it fits. Rejected: tombstones (the data would stay, against PACK-007's "erases"); several transactions (a failure halfway leaves progress without its pack). The schema version is unchanged: no store or index is added.

A draft flushed after the removal is skipped when its pack is gone, checked in the same transaction as the write.

### D5 «Убрать демо»

On the demo's book area, «Убрать демо» turns into the inline question «Убрать демо и его прогресс?» with «Да, убрать» and «Отмена». Focus moves to «Отмена»; Escape cancels and returns focus to «Убрать демо». No dialog (PROD-009). A failed write says so in the card and changes nothing.

### D6 Offers

On a clean start Today shows two equal cards: «Попробовать демо» with its action, and own books with one line that they come with the next update, and no button. The own-book action and PROD-002's remaining scenario come with `add-own-book`.

### D7 Programs

The demo program is active while the demo is stored, also beside own books; `activeProgram` stays unused. Without a program Today shows the book cards of all books and their units, no goal or today card. Topics says topics come with a program; while the demo is offered it links to Today, and once an own book exists it has no demo link.

### D8 Study

`useUnit` calls `library.addDemo()` instead of its own copy. A demo address with an own book stored and the demo absent shows the not-found wording without the offer.

### D9 Done states stay outside

Done counts stay where they are computed now, from attempts. The store holds what is stored, not progress, so a check does not re-render the library.

## Constitution

- **C-06**: Pinia is in the first chunk. The ADR gives `pnpm size` before and after; the growth must stay within about 3 kB gzip, or the work stops for the owner's decision (fallback: a composable store without the dependency).
- **C-08**: the store is in `src/ui/library/`; `removePacks` is in `src/storage`.
- **C-12**: ADR 0006 "State management with Pinia": `pinia` 4.1.x pinned exactly, its peer `@vue/devtools-api` 8 with `devtools-kit`; what it replaces (module refs); size; `pnpm audit` clean; its licence in `third-party-notices.txt`.
- **C-05**: no schema version change, no migration.

## Risks

- **The dependency.** Its peers add size; the gate above decides.
- **Shared state in tests.** Each test needs a fresh Pinia: a helper in `src/ui/testing`, used by `study.fixture`, `StartView.test` and `StudyView.demo.test`.
- **Two tabs.** The demo removed in one tab while the other has a demo unit open: on focus the other tab shows the unit as unavailable and writes nothing.
- **A late draft.** A draft flushed after removal is skipped (D4).
