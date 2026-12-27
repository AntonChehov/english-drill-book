## Round 1

Reviewed: 31e5f342b185
Verdict: changes requested

### F1 Background refresh drops catalogue focus
Severity: critical

`src/ui/views/LibraryView.vue:33–45` unmounts every catalogue control while refreshing. With a card’s Add button or Study link focused, switch tabs and return: the window-focus listener (`src/ui/storage.ts:51–67`) triggers `library.refresh()` (`src/ui/library/library.ts:237–241`) even when nothing changed; the focused node is removed and focus falls to the body. This also detaches the invoker stored by `OwnBook.vue:134–139`, so closing the form cannot return to the same edition even when it is still available. Keep unchanged controls mounted during a background refresh, or restore focus to the equivalent control by ID (a surviving heading only when it no longer exists). Cover refresh from a focused catalogue control, not just from inside the form.

### F2 Demo add and removal leave no focus target
Severity: critical

`src/ui/views/LibraryView.vue:36` mounts `DemoBooks` without handling `added`; Today already handles it (`src/ui/views/StartView.vue:62`). From Library, activate «Попробовать демо» with Enter: its button disappears on success and `DemoBooks.vue:45–50` only emits an event. Confirming removal likewise drops the focused «Да, убрать» button without a handoff (`DemoBooks.vue:97–112`, `158–167`). Move focus to a surviving heading, the newly added content or the restored demo action as appropriate, without stealing focus if the learner moved away.

### F3 Reopening the current edition discards chosen files
Severity: critical

The catalogue Add buttons stay active while the shared form is open (`src/ui/components/BookCards.vue:112–128`). Open Golitsynsky, choose one PDF without saving, then activate that same card’s Add button again. `src/ui/components/OwnBook.vue:57–84` reloads the saved selection and replaces the current handles with it or `{}`, silently losing the chosen file. Refocus the existing form when its edition is activated again; do not reset an in-progress selection without a deliberate switch or close.

### F4 Golitsynsky is missing its book title
Severity: critical

`src/domain/books/own.ts:16–22` gives the catalogue «Голицынский (9-е издание)» as the title and «Ю. Б. Голицынский» as the author. The entry shows the surname twice and never shows the book’s title, required by BOOK-001 so learners can recognise their copy. Use the edition’s bibliographic title in the catalogue, keeping the author and edition visible and the stable ID unchanged.

### F5 Installed unit links bury the remaining catalogue entries
Severity: minor

`src/ui/components/BookCards.vue:71–128` renders every installed unit link before the first missing edition. After adding English Grammar in Use, keyboard users following the page’s tab order must traverse more than 100 Study links before the next per-edition Add button. Put the short catalogue before the unit lists, or provide a direct keyboard jump to its add controls.

### Notes

Reviewed the full committed diff from `origin/main` (`5aaec5b`) to `775d598b6b`. Stack: Vue 3.5, Pinia, Vue Router, TypeScript and Vite. The add flow reuses the existing local verification and pack transaction; no attempt deletion or storage migration was introduced. The offline Murphy test checks that prior demo progress remains after import and reload. Browser and visual checks were not rerun in this review.

## Round 2

Reviewed: 1a41b1d87fb3
Verdict: changes requested

- F1: fixed
- F2: not fixed — successful operations hand off focus, but a refused demo removal leaves keyboard focus on the body. `DemoBooks.vue:122–140,196–199` natively disables the focused confirm button while the write is pending. If the write is refused after the button loses focus, the error branch only sets the alert and re-enables the button. Keep the confirm button focusable while it is busy (the handler already guards against a second submission), or return focus to it on failure if the learner did not move away.
- F3: fixed
- F4: fixed
- F5: fixed

### F6 Enabled Add buttons silently ignore activation during a library refresh
Severity: critical

After the first successful read, `src/ui/views/LibraryView.vue:57–74` keeps the own-edition Add buttons mounted and enabled during refresh and after a refresh failure. Activate one during a pending read, or after the Library shows «Не удалось прочитать книги»: `src/ui/components/OwnBook.vue:57–74` silently returns without opening the form. The demo offer has the same problem during loading (`src/ui/components/DemoBooks.vue:38–53,170–177`; `src/ui/library/library.ts:105–108`). Keep the controls mounted for focus, but expose that they are disabled while the catalogue cannot act and re-enable them on a successful read.

### Notes

Reviewed the full diff from `origin/main` (`5aaec5b`) to `b66eb17139`. The fixes preserve the PDF handles when returning to the same edition, place import actions before Study links and leave learner progress writes unchanged. Browser and visual checks were not rerun.

## Round 3

Reviewed: 4ceaf57f35d9
Verdict: approved

- F2: fixed
- F6: fixed

### Notes

Reviewed the full diff from `origin/main` (`5aaec5b`) to `54b59ade6d`. Demo removal keeps the confirm button focusable during the write, so Enter can retry a refused transaction without stealing focus from another control. Own-book and demo Add controls stay mounted and expose their disabled state during refresh or read failure; the handlers prevent activation until the read succeeds. New regression tests cover these cases. No change to the learner-progress write path. Browser and visual checks were not rerun.

## Round 4

Reviewed: f8d5786085d8
Verdict: changes requested

### F7 A stale removal closes silently when the current demo was not removed
Severity: critical

The new guards in `src/ui/components/DemoBooks.vue:77–81,123–129` fix confirmation before the post-install read completes, but a ready snapshot can still be overtaken by another tab. Open the confirmation, then let another tab remove and reinstall the demo before this tab receives the update or before its delete transaction runs. The installation guard correctly preserves the new packs and progress (`src/storage/db/store.ts:808–820`). `src/ui/library/library.ts:242–248` returns `false` and starts a refresh; `DemoBooks.vue:129–139` ignores `false`, closes the confirmation and never reports the refused removal. The learner sees the demo remain without an explanation, contrary to the PACK-007 refusal scenario. Distinguish a successful delete from a stale refusal; if fresh demo packs remain, explain that nothing was removed and require a fresh confirmation. Preserve the focus handoff and cover the `false` path separately from a rejected transaction.

### Notes

Reviewed the previously approved full diff against `origin/main` (`5aaec5b`) plus every change through `af84961dc6`. The delayed-read regression proves that removal stays unavailable and focusable until installation IDs are loaded, then succeeds. It does not exercise a concurrent replacement after confirmation. Browser checks were not rerun.

## Round 5

Reviewed: 12d574efdb58
Verdict: approved

- F7: fixed

### Notes

Reviewed the full diff against `origin/main` (`5aaec5b`) through `8a5b1679be`. A stale delete now reports that nothing was removed when replacement demo packs remain and requires fresh confirmation. A refresh that sees the replacement before submission also invalidates the question and hands off focus when needed. The two-tab browser regression checks that the replacement packs and their attempt survive, the notice is shown, and a fresh confirmation clears it. Browser checks were not rerun in review.
