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
