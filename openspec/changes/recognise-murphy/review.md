## Round 1
Reviewed: b1615ef7b8e7
Verdict: changes requested

### F1 Domain branch coverage fails C-10
Severity: critical

The [unit job for `2805f707`](https://github.com/AntonChehov/english-drill-book/actions/runs/52247227631/job/161569987445) passed 1,246 tests but failed domain branch coverage: 93.31%, required 95%. Add behavioral coverage, starting with the shifted calibration and negative cases below. The full-profile synthetic tests in `src/domain/books/murphy/recognise.test.ts:54–86` distribute uniform markers across key pages; they do not exercise the English grid-label or Essential `711` exceptions after shifts (`recognise.ts:148–152,223–230`).

### F2 Inserted key-page text can silently change an answer
Severity: critical

`src/domain/books/murphy/recognise.ts:160–203` accepts any text in the top key band as a continuation when the previous page had bottom-band text. Its competing-page search stops before the next page with a key label, even though that page can itself open with the real continuation. Extend the existing `recognise.test.ts:89` case: use `keyStarts: [30, 45, 45]`, add a second exercise and its key label below `pear` on page 11, and insert a note at x=45/y=80 on page 10. Recognition consumes the note as a key page, then `reader.ts:79–105` carries that text into the previous answer: `green pear` becomes `green <note> pear` without changing any item ID. Validate continuations against the actual key layout and reject competing interpretations rather than attach unrelated text.

### F3 Missing numbered answers can pass as a text model
Severity: critical

`src/domain/books/murphy/recognise.ts:219–247` requires the key label, but lets `reader.ts:311–350` accept nonempty, unnumbered text as a model even for a normally numbered exercise. In the shifted browser fixture, keep the `1.1` label and questions but replace the two numbered answer lines with a single unnumbered note: both numbered answer candidates disappear, the note satisfies the nonempty check, and the resulting `text` exercise no longer has the existing item IDs or automatic verdicts. For unknown digests, require the expected numbered pairing and keep genuinely manual, open and text layouts explicit. Test refusal without overwriting the saved choice.

### F4 Visible headings and badges depend on PDF run boundaries
Severity: critical

`src/domain/books/murphy/recognise.ts:28–37,63–73,99–109` matches theory headings and exercise badges against individual PDF.js runs, not reconstructed local lines. In either full-profile fixture, split the unchanged `Unit 1` heading into same-baseline `Unit` at x=112 and `1` to its right: neither run matches, so the complete shifted copy is rejected. Key labels already reconstruct lines. Do the same inside the heading and badge regions, with a split-run shifted regression for both editions.

### F5 A second tab can make a pending import stale
Severity: critical

`src/ui/components/OwnBook.vue:234–247` checks only the saved edition and a component-local revision. Tab A can start reading its saved PDF; tab B can then replace that selection with another compatible PDF of the same edition (or remove it). Storage notifications refresh the installed-book list (`src/ui/App.vue:36–40`), but the form's watcher only invalidates work when an edition becomes unavailable, so A still installs the old file and physical page map. Check the saved selection at the atomic install boundary, not just the edition before the read. Cover the two-tab race with shifted copies whose maps differ.

### F6 An ambiguous theory location can be reported as missing practice
Severity: critical

In `src/domain/books/murphy/recognise.ts:63–93`, the first matching next-unit heading fences off the current unit before uniqueness is checked. Insert a second plausible Unit 2 heading between Unit 1 theory and practice: the first problem becomes missing exercise 1, and the duplicate heading is only the second problem. `src/ui/own/add-own.ts:77–80` displays only the first, so BOOK-004's ambiguity explanation never reaches the learner. Resolve or report competing headings before using one as a boundary, and assert the Russian ambiguity message.

### Notes

Vue 3.5 / Pinia / Vite. Both selection and import hash the bytes they pass to local extraction; Golitsynsky remains digest-only. The browser tests check the actual stored digest and page count, distinct answer keys, physical page mappings and offline verdict persistence for both profiles. The PR is still draft, so the CI evidence gate was skipped as expected. I inspected the CI results; no local builds or product tests were rerun.

## Round 2
Reviewed: 45dc301720a8
Verdict: changes requested

- F1: fixed
- F2: not fixed — the competing-page scan only checks the first key column; continuation text in a later column can still be combined with an inserted note.
- F3: not fixed — a partially missing numbered key can still turn an unanswered item into a supposed worked example.
- F4: not fixed — a heading split across the artificial x=100 boundary still fails even with identical glyph positions.
- F5: fixed
- F6: fixed

### Notes

Fix of F1: [CI on `bf9594e`](https://github.com/AntonChehov/english-drill-book/actions/runs/52312500805/job/161786349555) passes the domain gate; `recognise.ts` reports 98.02% branch coverage. Tests now cover the three shifted printed-label calibrations.

F2 remaining: In the new regression at `src/domain/books/murphy/recognise.test.ts:210–233`, move all three runs on page 11 to x=195, the next calibrated column (`start=45`, `pitch=150`). Leave the page 10 note at x=45. The lookahead at `recognise.ts:182–200` filters out page 11's continuation and label, so it takes page 10 as a continuation. The ordinary marker scan accepts page 11, and `reader.ts:79–105` appends both texts to item 2 before it opens key `1.2`. The accepted answer still changes from `green pear` to `green A note pear`. Use the same calibrated column scan for both decisions.

F3 remaining: In `e2e/murphy-fixture.ts:52–59,71–79`, remove only `2 cat` from key `1.1`, leaving the blank for item 2 and the numbered answer `3 dog`. The new `reader.ts:317–324` guard sees a nonempty numbered map. `matchingIds` at lines 249–259 treats both items 1 and 2 as examples because the first remaining answer is 3, so import keeps only item 3. Preserve confirmed examples but refuse a missing answer for a numbered prompt that still needs a response.

F4 remaining: The split-run regression at `recognise.test.ts:177–194` keeps both heading runs right of x=100. Compare a single `Unit 1` run starting at x=90 with the same visible heading using `Unit` at x=90 and `1` at x=150. The first matches; `recognise.ts:42–54` puts the split runs in separate reconstruction groups and neither matches. Reconstruct named headings across the heading region and use the left-hand boundary only for standalone numeric badges.

Fix of F5: The install checks file-handle identity in the same transaction as the pack write (`src/storage/db/store.ts:606–652`). The two-tab browser regression covers replacement with a differently shifted copy and removal. Fix of F6: heading uniqueness is checked before setting practice boundaries, and the browser regression requires the Russian ambiguity message. No local product tests rerun.

## Round 3
Reviewed: b7f9ac009710
Verdict: changes requested

- F2: not fixed — the scan covers all three columns, but ignores real continuation text below its fixed top band and can still attach an inserted note.
- F3: not fixed — a missing leading answer is still treated as a worked example when the exercise requires a response but its blank is not an extracted character.
- F4: not fixed — the x=100 heading case is fixed, but the x=200 heading and x=110 badge cutoffs still split visible markers before reconstruction.

### Notes

Fresh replacement reviewer after the previous review could not be resumed following a long gap. Reviewed the whole diff against `origin/main` at `4302958`. CI run `52482597659` passed on that SHA after the unrelated light-theme reload failure. No local product tests rerun.

F2 remaining: In `src/domain/books/murphy/recognise.test.ts:223–261`, keep the inserted note at y=80 and move page 11's `pear`, `1.2` label and answer to y=160, 200 and 215 respectively. Without the note, the labelled page still gives `green pear`. With the note, `recognise.ts:190–214` ignores the real pre-label continuation because it is below y=150, then `reader.ts:79–105,149–179` yields `green A note pear`. Check competing pre-label text across the same key region the reader actually consumes.

F3 remaining: In the missing-first-answer regression, render the second prompt as `2 A` followed by a drawn answer line rather than underscore glyphs (`e2e/murphy-fixture.ts:51–58,71–80`). The complete version still pairs items 2 and 3. Without answer 2, `src/domain/books/murphy/reader.ts:245–263,335–353` accepts items 1 and 2 as examples and imports only item 3. The absence of a blank glyph is not evidence of a completed example; require positive evidence for omitted leading items or refuse the incomplete key.

F4 remaining: In `src/domain/books/murphy/recognise.test.ts:177–204`, a single `Unit 1` at x=170 is accepted, but the identical heading in two runs (`Unit` at x=170 and `1` at x=220) is not. Likewise a single `1.1` badge at x=98 is accepted, but `1.` at x=98 and its final `1` at x=112 are not. `recognise.ts:58–68,84–90,124–128` clips runs before rebuilding the marker. Apply the position bound to the marker start, not every fragment.

Minor: The new x=100 split-heading test checks recognition, but its extracted title is just `1`: `reader.ts:374–382` drops `Unit` at x=90. The transactions and browser tests still cover F5's pending-read replacement and removal; the Russian ambiguity regression covers F6.

## Round 4
Reviewed: 26e3bb10da11
Verdict: changes requested

- F2: fixed
- F3: fixed
- F4: fixed

### F7 Complete shifted copies now require an invented example label
Severity: critical

`src/domain/books/murphy/reader.ts:258–276` now refuses every omitted leading item unless its extracted prompt begins with `Example` or `Solved example`. For a concrete regression, use the positive shifted Essential fixture with `unmarkedFirstExample: true` and leave both numbered answers present. Item 1 is still the completed example `1 A fox` used by the original fixture on `main`; only items 2 and 3 need answers. The exact reader keeps both keyed items, but the shifted reader rejects the whole book. Round 4 makes the positive fixtures pass by adding `Example` to the original exercise and turns the original wording into a negative case (`e2e/murphy-fixture.ts:59–79`, `e2e/murphy-review.spec.ts:5–30`). This breaks BOOK-004 parity. Use calibrated evidence for which leading item IDs are worked examples, not a mandatory word in the prompt. Keep the vector-blank refusal and add a positive test with the unchanged example.

### Notes

Reviewed the whole diff against `origin/main` at `460c6e0`; CI run `52485574956` was green. No local product tests rerun.

Fix of F2: the competing-page scan now uses the same pre-label text as the key reader; the y=160 and multi-column cases exercise the reported corruption. Fix of F3: the drawn-blank fixture refuses the missing answer and preserves the saved choice. Fix of F4: both profiles now cover reconstruction across the x=200 heading and x=110 badge cutoffs, including the title and exercise task.

## Round 5
Reviewed: ea3f6674d2c7
Verdict: changes requested

- F7: fixed

### F8 Missing numbered prompts can pass as a text exercise
Severity: critical

In the positive shifted Essential fixture, remove all three numbered prompt runs from exercise `1.1`, leaving its badge, instruction, and numbered key intact (`e2e/murphy-fixture.ts:48–84`). `src/domain/books/murphy/reader.ts:349–407` finds no numbered questions but does find numbered answers, bypasses the mismatch guard, and emits a valid `text` exercise with an empty prompt and the numbered answers as its model. Both selection and import accept the incomplete copy; Study loses item IDs 2 and 3 and their automatic checks. For recognition, reject this inverse pairing mismatch outside explicit manual, open and self-check layouts. Cover refusal without replacing a saved choice.

### Notes

Reviewed the whole diff against `origin/main` at `ecf3ba1`; CI run `52488272060` passed on that SHA after the unrelated PROD-005 reload failure. No local product tests rerun.

Fix of F7: both shifted browser fixtures again use the original completed `1 A fox` without an invented label and check verdicts for items 2 and 3. The refusal fixture instead leaves a real blank in item 1; the separately tested missing second answer still has a vector-drawn blank.
