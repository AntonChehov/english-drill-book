## Round 1

Reviewed: 23f5572781da
Verdict: changes requested

### F1 Optional contractions can be accepted in fragments
Severity: critical

`src/domain/checking/text.ts:50–70,87–95`: model `We (can't) stay` and answer `We can stay` score `ok`: the matcher consumes `can` and skips `not` for free. CHK-010 makes the model word optional, not individual parts of its expansion. Give a model word one omission path and require all parts of the chosen reading when it is included.

### F2 The diff can mark matched text as missing
Severity: critical

`src/domain/checking/text.ts:142–152`: with model `I'll've stayed` and answer `will stayed`, both `I` and `have` are missing. The diff shows `I'll've` as missing before the matched `will`, with nothing missing after it. This contradicts CHK-011; preserve the positions of unmatched parts, collapsing them to the original word only when the whole word is unmatched.

### F3 Editing back to the checked wording restores the old diff
Severity: critical

`src/domain/study/view.ts:165–171` and `src/ui/study/drafts.ts:53–62`: check `Omar runs` in demo exercise 2.3, edit it to `Omar lives`, then undo or type `Omar runs` again. The previous verdict returns without another check, and still appears after reopening once the draft is saved. PLAY-006 clears the verdict until the next check; preserve the invalidation across draft writes instead of deriving it solely from text equality.

### F4 An oversized draft disables sample reveal and manual completion
Severity: critical

`src/ui/study/attempts.ts:81–96,123–137,157–164,210–217`: paste 10,001 letters into an unfinished text exercise and check. The notice preserves the draft, but both «Показать образец» and «Выполнить упражнение» still try to put that draft in an attempt. `newAttempt` rejects it (`src/domain/progress/attempt.ts:125–137`) before the error handler runs, so neither action succeeds or offers recovery. Preserve the full draft separately and keep these non-check actions usable without an oversized attempt answer.

### F5 Long checked words force horizontal scrolling
Severity: critical

`src/ui/study/ExerciseBlock.vue:154–160,340–353`: check a 200-letter unbroken word in demo exercise 2.3 at a narrow viewport. The textarea fits, but the diff renders the whole word in an inline span with no wrap opportunity, overflowing the column and requiring two-dimensional scrolling to read feedback (C-07, WCAG reflow). Allow long words to wrap inside the diff.

### F6 An unchanged diff is recalculated while typing in another exercise
Severity: minor

`src/ui/study/StudyView.vue:282–289` calls `viewOf` on every entry on render. Once a large text has a verdict, an edit in another field reruns its full alignment (`src/domain/study/view.ts:165–171`, `src/domain/checking/text.ts:76–101`). The permitted single-letter inputs in the limit test require over 12.5 million cells and about 25 MB per pass; a scaled 0.5-million-cell probe took 21–48 ms locally in Node. Keep the result derived, but reuse it until the checked answer or model changes.

### Notes

The Vue 3.5 / Pinia Study flow reuses the committed-attempt path and the polite live region; the offline test waits for worker control and for the edited draft to reach IndexedDB before reloading. Reviewed the browser test statically; no build or suite run.

## Round 2

Reviewed: 049038818ead
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed
- F5: fixed
- F6: fixed

### F7 A focused field can recreate a draft already consumed by another tab
Severity: critical

`src/ui/study/unit-read.ts:131–135` and `src/ui/study/reread.ts:141–160`: save a draft, open that exercise in two tabs, and focus the second tab's textarea without editing. Check the draft in the first tab. The first tab consumes it, but the second tab's reread treats its old `textEdited` flag as a fresh edit and writes the already checked wording back to IndexedDB. The verdict then disappears on reopen. This does not require two competing identical-valued writes: there is no second learner edit at all. When a settled focused field matches the newly checked answer, do not recreate its consumed draft solely from the pre-reread flag.

### F8 A verdict for superseded wording is still announced
Severity: critical

`src/ui/study/attempts.ts:125–140,173–181`: start a text check, then edit the textarea while the write is pending. Once the check commits, the visible diff is correctly hidden, but the live region still announces «верно» or «неверно» from the old answer with no indication that it refers to superseded wording. Keep the saved attempt, but gate the verdict announcement on the same current-answer condition as the visible feedback.

### F9 An out-of-order check can consume an answer it does not restore
Severity: critical

`src/storage/db/store.ts:429–455`: check one answer, move the system clock back, then edit and check a different answer. The second transaction deletes the matching draft even though the log derives the first check as latest (`src/domain/progress/derive.ts:85–94,127–142`). Reopening restores the first answer, not the text just checked; the second answer survives only in the log. Consume the draft only when the resulting state restores that check, or ensure a new text check sorts after the prior effective check before consuming it.

### Notes

The transaction now reads the draft and log as one snapshot and leaves a distinct saved draft intact. The same-tab edit-away/back case, the oversized-draft actions, and the width and cache fixes have focused regression coverage. No build or suite run in this review.

## Round 3

Reviewed: 3aa0694144db
Verdict: changes requested

- F7: fixed
- F8: fixed
- F9: fixed

### F10 A passive focused copy overwrites another tab's newer draft
Severity: critical

`src/ui/study/reread.ts:141–159`: save `Omar runs` in exercise 2.3 and open it in two tabs. In tab A, focus the textarea but do not type. In tab B, replace the text with 10,001 letters, let the draft save, then reveal the sample. A ignores the draft-only update while the field is focused. When the reveal adds an attempt, A sees the fresh draft, but calls `setAnswer` with its old `Omar runs` because the texts differ. That schedules a write that overwrites B's draft. The long answer is not in the reveal attempt (`src/ui/study/attempts.ts:63–70,212–219`), so reopening loses it, violating DATA-012. Distinguish a passive focused copy from locally edited text before writing it back; test with a distinct saved draft and no input in the focused tab.

### Notes

The original focused-copy case with equal wording no longer queues a write. The live announcement checks that the committed attempt still judges the current text, and the clock-rollback fix orders the check and consumes the draft in one transaction. No build or suite run in this review.

## Round 4

Reviewed: b1eb5d2644ff
Verdict: approved

- F10: fixed

### Notes

Only local input in the current focus session can carry an older field value through a reread. Field blur, window blur and page hiding end that session without dropping pending draft writes. The new component cases simulate an external write and focus refresh: they assert retained oversized text after reopening for passive fields, and distinguish an actively edited field. They do not by themselves exercise browser delivery of cross-tab events. No build or suite run in this review.

## Round 5

Reviewed: d109af0383cd
Verdict: changes requested

### F11 A returning learner can be graded against the old demo model
Severity: critical

With the preceding demo course already installed, reload directly into demo unit 2 after deployment. `src/ui/library/library.ts:172–210` starts rebuilding the stale pack without awaiting it; `src/ui/study/unit.ts:107–129` and `unit-read.ts:143–154` can open the old model while that rebuild is still downloading. The same-tab replacement does not reload the open unit, and `src/ui/study/pages.ts:33–66` fetches the new PDF by URL. A learner who includes `He doesn't drive to work` from the new page can therefore have the whole sentence marked extra. Study should wait for the demo refresh or adopt the refreshed pack before comparing answers against the changed exercise. Cover a direct Study reload with an installed pack of the preceding PDF hash, not just a fresh demo install.

### Notes

The updated PDF has 12 pages, its digest matches both metadata files, and its prompt and expanded model agree with the generated text and pack. The new browser assertion exercises a contracted answer against that expanded model on a fresh install. Re-reviewed the content change against the previously reviewed implementation; no build or suite run in this review.

## Round 6

Reviewed: b7c3c6d7d7d0
Verdict: changes requested

- F11: not fixed — the successful refresh is now awaited, but a failed refresh can still pair the old model with the new PDF. With the preceding demo installed, fail only `demo/drills.pdf`, leave `demo/course.pdf` reachable, and reload directly into course unit 2. The repair reads the new course, fails on the drills, and stores neither (`src/ui/demo/add-demo.ts:74–89`, `src/ui/library/library.ts:118–156,234–236`). Study then accepts the old pack (`src/ui/study/unit.ts:107–130`) while independently showing the new course PDF (`src/ui/study/pages.ts:33–66`), so the new sentence is still graded as extra. Keep the saved exercise usable offline without showing a PDF whose edition does not match that fallback pack, or refresh the current course independently. Cover a partial repair failure with the course PDF still reachable.

### Notes

The new direct-link browser case covers the successful upgrade and draft retention. The fallback component case verifies that the saved unit opens when repair fails, but not that the pages match its model. Own-book Study skips the demo wait. No build or suite run in this review.

## Round 7

Reviewed: dd5b63738c03
Verdict: changes requested

- F11: fixed

### F12 Refreshing the demo silently changes a saved verdict
Severity: critical

Follow the partial-repair case in `e2e/study.spec.ts:434–449`: the answer without the new driving sentence is accepted and saved against the old model. Now restore access to the drills PDF and reopen without editing the answer. `src/domain/study/view.ts:90–103,182–193` restores the answer but derives its verdict against the new model; the saved «Верно» becomes «Неверно» with a new missing sentence even though no check was made, contrary to PLAY-005. The current browser case edits the answer before reopening, masking the regression. Keep the saved verdict authoritative, and do not show a new-model diff as though it were the saved one; cover refresh after an unchanged fallback check.

### Notes

The fallback now checks the PDF identity before using the shared cache; a mismatched demo PDF is not shown and the saved exercise remains usable. The browser case covers both partial failure and subsequent successful refresh. No build or suite run in this review.

## Round 8

Reviewed: ed9e07e2e047
Verdict: changes requested

- F12: not fixed — the saved verdict now stays intact, but `src/domain/study/view.ts:184–190` still displays a different model's diff whenever the old and new verdicts agree. In the same partial-refresh test, check `Omar runs` instead of the complete old answer. It is «Неверно» against both editions, so after refresh the UI adds `does`, `not` and `drive` to the missing words without a check. Those words were not part of what the learner was asked to write. Do not treat equal verdicts as proof of an unchanged model; distinguish the edition that was checked, for example using the existing attempt `packVersion` with a course version bump. Verify that a saved wrong answer does not acquire newly missing words on refresh.

### Notes

The new browser case covers the saved correct verdict and the explicit new check against the refreshed model. No build or suite run in this review.

## Round 9

Reviewed: 506a6074a133
Verdict: changes requested

- F12: fixed

### F13 Retrying after a pack refresh can record the wrong model version
Severity: critical

In the old demo fallback, check `Omar runs` and let saving the attempt fail while its draft is saved. Let a second tab refresh the pack, then return to the first tab and click «Повторить». The reread replaces the exercise but keeps its retry (`src/ui/study/reread.ts:139–168`). The retry still grades the old model captured by the original check, but `contextOf` stamps the currently loaded pack version (`src/ui/study/attempts.ts:98–100,157–159,183–191`). Both verdicts are `bad`, so even the new version guard now shows the new missing words for a check that used the old model. Capture the model and its pack version together for retry, or rerun the whole check against the current exercise; do not mix them.

### Notes

For already committed checks the edition guard retains the verdict without reconstructing a diff, including when both editions would return `bad`. An explicit new check uses the refreshed model. No build or suite run in this review.

## Round 10

Reviewed: 89dc55180d77
Verdict: approved

- F13: fixed

### Notes

Retry saves the original text attempt, including the verdict and the pack version it was checked against. Draft deletion still requires the original edit count and checks the stored draft in the same transaction. The regression covers a failed write, a pack refresh, a retry without a mismatched diff, and a fresh check against the new model. The cross-tab draft test now uses the installed demo version, so its diff assertion exercises the same-version path. No build or suite run in this review.
