## Round 1

Reviewed: 3c89c4aa16f9
Verdict: changes requested

### F1 Preserve the saved-selection explanation for Murphy editions

Severity: critical

`src/ui/components/OwnBook.vue:209` replaces the explanation for every edition. Save either Murphy edition, reload Today, and reopen the form. It shows the saved file alongside an instruction to save the selection, with no explanation that study is unavailable. The existing PACK-005 “Complete selection after reload” scenario requires that explanation, and this delta adds Golitsynsky import only. Retain the explanation for the two Murphy editions and update the existing scenario in the delta for the newly supported branch.

### F2 Announce the imported book title in Russian

Severity: critical

`src/domain/books/golitsynsky/reader.ts:181` supplies the Russian title «Голицынский (9-е издание)». After import, `src/ui/components/BookCards.vue:55` exposes the whole heading as English to assistive technology, including the Russian edition label. Carry the appropriate language into that heading to meet C-07.

### F3 Give the exercise page action accurate availability

Severity: minor

Open a Golitsynsky unit after importing it and activate an exercise number. `src/ui/study/ExerciseBlock.vue:61` advertises a page action, but `src/ui/study/StudyView.vue:76` and `:101–105` make it a silent no-op because the imported pack has exercise page ranges only. Show the number as an exercise heading with an accurate page-availability indication until own PDF rendering ships.

### Notes

Reviewed all 20 changed files at commit `1563bfe`. Strict OpenSpec validation and the diff whitespace check passed. The import hashes the PDF buffer passed to PDF.js and publishes the library entry after the pack and both handles commit together.

## Round 2

Reviewed: 4bacf665656f
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed

### F4 Assert the saved exercise mark after the offline reload

Severity: critical

`e2e/golitsynsky.spec.ts:91–101` marks exercise 1 done and waits for the focus move, which follows the committed attempt. After clearing the selection and reloading offline, the test still expects «0 из 567 упражнений сделано». The card can show zero while `src/ui/demo/progress.ts:14` reads the stored progress asynchronously. This can pass on the initial render and can fail if the progress read finishes first. Wait for «1 из 567 упражнений сделано» after the offline reload so the test verifies the mark survived (PACK-005, C-05).

### Notes

Reviewed the full diff at `3dab434`, including every change since round 1. Strict OpenSpec validation, the diff whitespace check, and 31 targeted unit tests passed. The Chromium import test passed three runs against the exact commit's preview with the transient assertion described in F4.

## Round 3

Reviewed: 5cc357b46a3e
Verdict: approved

- F4: fixed

### Notes

Reviewed the full diff at `a37fa6c`. The only change since round 2 is the assertion that the card shows one completed exercise after the saved selection is removed and Today reloads offline. The targeted Chromium test passed against a scratch production build of this commit. Strict OpenSpec validation and the diff whitespace check passed.
