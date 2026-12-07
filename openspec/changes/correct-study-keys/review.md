## Round 1

Reviewed: bcd1974e2f0e
Verdict: changes requested

### F1 A key correction prevents later manual completion rollback

Severity: critical

In `src/domain/progress/corrected.ts:74–80,95–104`, a correction permanently locks in the exercise's prior completion, even when the corrected key leaves the completing check unchanged. Complete an exercise, add an already accepted answer as a variant, then count a different item in that check as wrong. The row is wrong by hand and the exercise still counts as done, contrary to PLAY-009. Keep the protection tied to the completing check so a later explicit manual change can still withdraw its completion.

### F2 A pack rebuild can erase completion earned after a correction

Severity: critical

In `src/storage/db/store.ts:338–343`, rebuilding the pack discards the corrected projection. Replay in `src/domain/progress/corrected.ts:30–55,72–104` then uses the new extracted key for checks made after the first correction. Start with an incomplete check, add “red” to an item whose extracted answer is “blue”, and complete the exercise with “blue”. Rebuild with the same IDs and a new extracted answer “yellow”. The added “red” survives, but the completed exercise becomes in progress and drops from aggregate counts. Preserve completion earned under the previous effective key while updating the current verdicts.

### F3 Replacing a key can hide a manual verdict and its undo

Severity: critical

In `src/domain/progress/corrected.ts:42–48`, regrading a previously checked blank against a new nonblank key deletes its result. For an item whose original key accepts a blank, check it alongside a typed item, set the blank item's verdict by hand, then replace its key with a nonblank answer. The check still holds the manual override, but the row loses its verdict and undo action because `deriveExercise` only projects items with a result. Preserve the manual verdict and its undo when regrading an answer that would now have no automated verdict, as required by PLAY-022.

### F4 Unrelated Study actions can close a failed key editor and discard its draft

Severity: critical

In `src/ui/study/ItemRow.vue:51–70`, the editor treats any successful exercise action as its own save after a failed save. Fail a replacement write, then reveal an answer in the exercise. The reveal clears the shared failure in `src/ui/study/attempts.ts:90–103` and the editor closes even though the replacement never saved. Conversely, cancelling the editor leaves the exercise-level retry able to commit the cancelled replacement. Tie the draft, retry and close to the specific replacement and cover a failed save followed by another exercise action or cancellation.

## Round 2

Reviewed: 573d5c6e9c22
Verdict: changes requested

- F1: not fixed — Counting a correct row as wrong now withdraws completion. Undoing a manual “correct” still leaves the check complete when its automated verdict is wrong. With A's key “blue” and B's key “green”, check A “wrong” and B “green”, count A as correct, and undo. The exercise correctly becomes in progress. Add B's existing “green” as a variant and replay resurrects completion with A still wrong. Adding the variant before undo also leaves the exercise done. Replay keeps the historical override's completion after its manual verdict is gone (`src/domain/progress/corrected.ts:64–86`), contrary to PLAY-009.
- F2: not fixed — Rebuilds retain completions recorded by a later check, but still lose completion earned directly by correction. With keys A “blue” and B “green”, check A “gold” and B “wrong”, then add “gold” to A. Check A “blue” and B “red”, then add “red” to B. The second check now completes the exercise, although both original checks recorded `complete: false`. Rebuild with the same IDs and A's extracted key changed to “yellow”. The verdict should change and the exercise should retain its done status and the date of the second check. Replay currently loses both (`src/domain/progress/corrected.ts:91–105`).
- F3: fixed
- F4: fixed

### F5 The editor discards text entered while a replacement is saving

Severity: critical

In `src/ui/study/ItemRow.vue:55–65,234–259`, the save button is disabled during the write, but the editor still accepts input and Enter. In a mounted Study test with a delayed append, save “first draft”, type “second draft” and press Enter while the first write is pending. `keep` drops the second submission as busy, the first save closes the editor, and the log contains only “first draft”. Prevent editing and repeat submission during the pending save, or keep newer text available when the first save succeeds. Match Escape to the disabled Cancel button while the write is pending.

### Notes

The focused domain, storage, and mounted Study tests passed (24 tests). An additional in-memory mounted Study test reproduced F5. The future-schema fixture uses 1000 independently of the application's migration imports and still writes the same sentinel data.

## Round 3

Reviewed: 83928396d649
Verdict: changes requested

- F1: not fixed — The cases from round 2 pass, but multiple corrections can still make a manual completion permanent. With keys A “blue” and B “green”, check A “wrong” and B “green” and count A as correct. Replace B's key with “yellow”, add the checked “wrong” as a variant for A, then replace A's key with “purple”. Undo A's manual “correct”. Both rows are now wrong and the exercise remains done. No correction yielded an all-correct automated check. Adding “wrong” to A yields empty completion evidence even though B still fails, because `src/domain/progress/corrected.ts:142–154` treats the current manual requirements as sufficient when only the prior, manual-dependent proof qualified. The pre-correction snapshot can make the same inference at lines 123–127. Keep the original manual dependency unless a complete regrade supplies sufficient evidence to replace it.
- F2: fixed
- F5: fixed

### Notes

All 29 focused domain, storage and mounted Study tests passed. The F1 sequence produced `done: true` and two bad verdicts after undo both with persisted evidence and with the same correction events stripped of evidence, confirming that the pre-correction snapshot can independently promote the protected completion. The storage test now covers correction-earned completion and its date after a rebuild and reopen. The export fixture remains valid and the delayed editor test covers disabled input, Enter, Escape and the committed text.

## Round 4

Reviewed: 490fcf2b354f
Verdict: approved

- F1: fixed

### Notes

Both evidence paths now require all current verdicts to be correct before recording new completion evidence. The round 3 sequence withdrew completion after undo with and without persisted evidence, against both the original and rebuilt keys. The storage regression also verified the result after invalidating the projection and reopening the database. All 31 focused domain, storage and mounted Study tests passed.
