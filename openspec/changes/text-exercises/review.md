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
