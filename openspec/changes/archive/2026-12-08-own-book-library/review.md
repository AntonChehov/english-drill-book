## Round 1

Reviewed: 16346c142ebe
Verdict: changes requested

### F1 Library refresh drops picker focus

Severity: critical

`src/ui/components/OwnBook.vue:250` removes the entire form when `library.refresh()` changes the status to `loading`. App runs this refresh on window focus and writes from another tab (`src/ui/App.vue:39`, `src/ui/storage.ts:55–65`). In Chromium on this build, open the form with Enter, then dispatch the window focus event. The focused edition selector detaches and the replacement leaves focus on `BODY` even though the list of editions is unchanged. Preserve the keyboard position as availability refreshes and move focus to a visible control or heading when an edition or the form disappears.

### F2 The Murphy reimport scenario conflicts with edition availability

Severity: critical

`openspec/specs/content-packs/spec.md:262–266` still requires the learner to import an already installed Murphy edition again. The new `content-packs` delta modifies only `PACK-005 Own-book edition and PDF selection`, and the form now excludes installed editions. Update the delta for `PACK-005 Local Murphy pack construction` to describe the approved behaviour and keep the assertion that the learner can open the installed edition with its progress intact.

### Notes

Reviewed the whole diff against `origin/main` at `997909a094dc083a5d52141dec5ad9b8c4aa6f94`. Vue 3.5, Pinia and Vite. The App, Today and OwnBook unit suites passed 48 tests. Reproduced the focus reset on the scratch production build in headless Chromium.

## Round 2

Reviewed: 59fd0805db64
Verdict: changes requested

- F1: not fixed — An unchanged refresh keeps focus. If the last edition becomes unavailable while a focused Save is pending, the form disappears and focus remains on `BODY` after Save completes.
- F2: fixed

### Notes

Fix of F1: In headless Chromium, the edition selector and file button kept focus through an unchanged refresh. To reproduce the remaining case, open a form with one available edition, activate Save with a synthetic PDF whose verification is deferred, and refresh after the last pack becomes present. Let verification succeed and wait for «Выбор сохранён.». `src/ui/components/OwnBook.vue:104` skips focus recovery while busy, and Save has no recovery after the focused control disappears.

Fix of F2: The Murphy pack-construction delta updates the scenario to check that an installed edition remains absent from the add choices and the completed exercise retains its progress.

Reviewed the full diff at `f27be4794538c7dd2d6c9924386e65c052b84b85`. The App, Today and OwnBook unit suites passed 50 tests. At 360 px in Chromium the field cleared the returning Study bar by 12.75 px and the new Library link opened in the same tab.

## Round 3

Reviewed: bbe7d46011a8
Verdict: changes requested

- F1: fixed

### F3 A successful import bypasses the remaining edition selector

Severity: critical

`src/ui/components/OwnBook.vue:104–106` moves focus to the heading when a successful import removes the focused import button while the form is busy. When import finishes, `src/ui/components/OwnBook.vue:225–228` sees that focus is already on the heading and leaves it there even when other editions remain. The Chromium Golitsynsky test fails at `e2e/golitsynsky.spec.ts:93` with the edition selector inactive. Return focus to the remaining edition selector after keyboard import while preserving a learner's deliberate focus change and the heading fallback when the form goes away.

### Notes

Fix of F1: Headless Chromium at 360 px kept both the edition selector and the file button focused through an unchanged refresh. With PDF verification paused during Save, the last pack's arrival moved focus to the heading, where it remained after Save completed. In the same run with focus moved to «Темы» before the pack arrived, that link kept focus through completion.

Reviewed the full diff at `6f53179d7fecdd0f57cbf954b5af608a31fdf4c5`. The App, Today and OwnBook unit suites passed 52 tests, including the installed-book progress assertions. The targeted Golitsynsky Chromium test failed as recorded above.

## Round 4

Reviewed: 96bbc009d05f
Verdict: changes requested

- F3: fixed

### F4 Leaving Study for Library can throw an uncaught PDF worker error

Severity: critical

The new Library link can leave Study while a local PDF read is pending. `src/ui/study/pages-drawing.ts:213–217` aborts that open on unmount. A run of the committed Golitsynsky test reached every flow assertion, then failed the console guard with `exception: Worker was terminated`. On the exact build in desktop Chromium, I reproduced the same uncaught error at `/#/library` three times. Import the committed original Golitsynsky fixture, defer local PDF range reads in Study by 300 ms, then click Library after a range read starts. Handle the canceled PDF open without an uncaught exception and keep the console guard active.

The control through the existing Today link failed with the same stack. The fault is in shared PDF cancellation. For a deterministic replay with `e2e/golitsynsky.spec.ts`, wrap each `File.slice()` result's `arrayBuffer()` in the existing `getFile` fixture, set a range-start marker when it is called and wait 300 ms before calling the original method. Enable that wrapper after import, enter Study, wait for the marker and activate the navigation link. The headless `pageerror` stack on the reviewed build was:

```text
Error: Worker was terminated
    at ensureNotTerminated (assets/pdf.worker.min-CIqJB0yW.mjs:28:1004623)
    at assets/pdf.worker.min-CIqJB0yW.mjs:28:1005763
```

### Notes

Fix of F3: Golitsynsky import returned focus to «Издание» in Chromium. At 360 px an unchanged refresh kept focus, and removing the last available edition during Save kept focus on the fallback heading or on the navigation link the learner had already focused.

Reviewed the full diff at `b1ddb7b4b036e64afa0d6ed876076a30384b1f60`. All 52 targeted unit tests and all eight own-book selection Chromium tests passed. Eleven subsequent runs of the committed Golitsynsky Chromium test passed. The reproduced cancellation shows the error depends on read timing.

## Round 5

Reviewed: e98678a7f928
Verdict: approved

- F4: fixed

### Notes

Fix of F4: Canceling an opening rejects the caller promptly. Local range startup can finish before disposal, with a one-second fallback that terminates a stalled dedicated worker. An opened document still uses the normal PDF.js shutdown handshake. Headless Chromium reached both Library and Today with no uncaught exceptions and terminated the worker in all four runs with 300 ms and 1600 ms range delays.

Reviewed the full diff at `318ab481362d014507b008b6dd5d52d0ce0c43e6`. All 58 targeted unit tests and 11 Chromium tests passed. They cover cancellation and reopening, picker focus, import, progress preservation and offline Study for all three editions.

## Round 6

Reviewed: 10bbe0779b99
Verdict: approved

### Notes

I am a fresh agent for this round. The previous reviewer could not be resumed.

Since round 5 only `d2a9d31` changed the change, rewording PROD-002 and PACK-005 in the delta specs. Every condition of the previous wording remains, in the requirement body or in a new scenario. PROD-002 keeps Today on first launch with both offers equal and one action each, the demo never offered after an own book, a demo added earlier kept and removable, the direct form from Today with no own book, the add action only through «Библиотека» otherwise, and the navigation link with study links. PACK-005 keeps the three editions, both Golitsynsky PDFs, saved selections as references to the device files, unchanged books and progress on save, the «Базовый уровень» and «Средний уровень» labels with red and blue, the form's control styles, rows, visible focus and actions, the selector limited to editions without a stored pack, and the update and explanation when all editions are added. No code or test changed, so behaviour still matches. Both IDs are still named by unit and Chromium tests, including `src/ui/views/Today.test.ts`, `src/ui/views/OwnBook.test.ts` and `e2e/own-book.spec.ts` (C-11). `openspec validate own-book-library --strict` passes. The rest of the diff is as approved in round 5.

Reviewed the full diff at `d2a9d31ee5d064653814572447e3ad0f485a337d`.
