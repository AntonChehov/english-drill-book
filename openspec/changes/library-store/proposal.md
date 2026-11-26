# Proposal

## Why

The library is demo-only module state: `src/ui/demo/state.ts` (`demoState`, `partialDemo`) and `check.ts` (`checkDemo`), read separately by `DemoBooks`, `TopicsView` and Study. Adding the demo is written twice (`DemoBooks.vue`, `addDemoAndOpen()` in `study/unit.ts`). A pack cannot be removed, and stored packs that are not the demo are ignored. Own books need one library that every view reads.

Size: large. Three requirements change, a store method deletes data, and a runtime dependency is added.

## What Changes

- **One library store.** A Pinia store `useLibrary` holds the stored books, the unreadable ones and the state of adding. `App.vue` loads it once and follows changes from other tabs. Views read it; `state.ts` and `check.ts` go. Stored packs that are not the demo are validated and listed.
- **Removing packs.** `Store.removePacks(ids)` erases packs, their attempts, derived state, drafts, focus topic and page zoom in one transaction. No schema version change.
- **«Убрать демо»** (PACK-007). An inline two-step confirmation removes the demo and its progress; own books stay.
- **Offers on a clean start** (PROD-002). «Попробовать демо» and an equal card for own books, which says in one line that own books come with the next update, with no button. Once an own book is stored the demo is not offered, in Today, Topics or Study.
- **Today without a program** (PROG-013). With own books only, Today lists their units with no goal or today card. The demo program stays active beside own books until the demo is removed.
- **Topics without a program** (PROG-008). Topics says topics come with a program, with no demo link once an own book exists.
- **Pinia** pinned, recorded in ADR 0006 with its size.

Requirements delivered: PACK-007 (added to `content-packs`); PROG-013 and PROG-008 modified in `today` and `topics`; PROD-002 modified in `app-shell`, except the action «Добавить свою книгу».

Left for later:
- **Adding an own book** (change `add-own-book`): the action, the document store and its migration; PROD-002 is complete there.
- **Choosing a program.** The `activeProgram` setting stays unused.
- **Day ticks** of the checklist stay when the demo is removed: they belong to no book.
