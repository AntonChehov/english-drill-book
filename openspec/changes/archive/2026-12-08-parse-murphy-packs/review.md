## Round 1

Reviewed: 9ae80299b992
Verdict: changes requested

### F1 Reject duplicate and empty numbered key items

Severity: critical

`src/domain/books/murphy/reader.ts:96` returns the same result for unnumbered text, duplicate item IDs and numbered items with no answer. At lines 234–269 an empty answer candidate list skips the pairing checks and imports the exercise as a free response. With synthetic prompts numbered 1 and 2, each of the keys `1. apple / 1. pear / 2. banana` and `1. apple / 2.` on separate lines produced a valid pack with a text model. Study then offers a free response instead of checking the numbered items. The approved design requires rejecting unexplained duplicates and omissions. Keep malformed numbered keys distinct from unnumbered models and report the failed pairing, with regression tests for both cases.

### F2 Preserve answer order across key pages

Severity: critical

`src/domain/books/murphy/reader.ts:71` appends runs from different key pages to one list with page-local coordinates. `numberedColumns` sorts that list by baseline, and lines 234–258 prefer its result when the IDs match. In a synthetic key, page 4 had item 1 `Red apple` at y=70 and item 2 `Green` at y=1060. Page 5 continued item 2 with `pear` at y=80. The pack validated with `Red apple pear` for item 1 and `Green` for item 2. Preserve page order when assembling each numbered key and test a continuation that precedes a prior item's baseline after the page break.

### Notes

Reviewed the whole diff on Vue 3.5.45, Pinia 4.1.0 and Vite 8.3.7. The import reuses the verified byte buffer and the existing atomic pack and file-reference write. The 37 focused tests passed. Both findings were reproduced with original synthetic input and the production pack validator.

## Round 2

Reviewed: c8feb37aa622
Verdict: changes requested

- F1: not fixed — A duplicate detected in the positioned key runs still passes through the merged-line fallback.
- F2: fixed

### Notes

The original duplicate and empty key cases now reject. A generated PDF with two numbered subcolumns at x=40 and x=110 in the same key band reproduced the remaining F1 failure through `extractText`, `readMurphy` and `validatePack`. The left subcolumn held `1. apple` and `2. banana`. The right subcolumn held `1. pear` and `2. grape` on the same baselines. The positioned parse detects duplicate IDs. `src/domain/books/murphy/reader.ts:284` falls back to the merged lines and stores `apple 1. pear` and `banana 2. grape` as keys. Reject the confirmed duplicate before falling back to the merged lines, with an exception only for a calibrated layout.

Fix of F2: key runs stay in page and column segments. The cross-page regression tests check the item that owns the continuation, including a continuation left of the next marker.

Reviewed the whole diff. All 45 focused tests passed.

## Round 3

Reviewed: 691e69e75f63
Verdict: approved

- F1: fixed

### Notes

The reader rejects a malformed positioned key before using merged lines. The generated PDF regression exercises the two same-baseline subcolumns from round 2 and returns `key-mismatch`. Calibrated numeric anchors retain the answer text, and the explicit manual exception keeps the complete extracted key for self-check.

Reviewed the whole diff. All 52 focused tests passed, including the cross-page continuation regressions.
