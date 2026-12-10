## Round 1

Reviewed: c35f6818d625
Verdict: changes requested

### F1 Coach steps do not highlight under the pointer

Severity: critical

Both steps in `src/ui/components/CoachToday.vue:41,60` keep the same background on hover. PROG-018 (`openspec/specs/today/spec.md:205`) requires each step of today's topic to highlight without a tooltip; the existing scoped rule in `ProgramToday.vue:307–313` and the demo-only test in `e2e/today.spec.ts:241–263` do not cover the new Coach steps. Reuse the hover treatment and assert it on Coach Today.

### F2 Tests do not distinguish the progress of two editions

Severity: minor

`src/ui/views/Coach.test.ts:26–55` checks that two buttons exist and that selection persists, but only the single-edition cases assert a passed count. A sidebar that showed the selected edition's totals for every row would pass. Give the two editions different progress and assert both displayed counts before and after switching.

### F3 Checklist reload scenario omits its demo-only precondition

Severity: minor

The PROG-009 scenario at `specs/today/spec.md:120–124` applies to any Today with a checklist, but the named checkbox and “the other two” exist only in the demo-only checklist. Scope the scenario to the demo without Coach so it agrees with the five-block rule and the coexistence scenario below it.

### F4 The selected edition duplicates the hidden-text utility

Severity: minor

`src/ui/components/CoachToday.vue:121,245–255` adds a local `.sr-only` rule for text that should stay in the accessible name. Reuse `.visually-hidden` from `src/ui/styles/base.css:189–199`, as the study controls already do.

### Notes

Reviewed all 14 files against `origin/main` at commit `72e4e1e670c543c88b13699ba08cf056b6500e87`. Vue 3.5, Pinia and Vite reuse the existing progress calculation and keep one daily tick store, with no dependency or storage format changes. Existing screenshot and axe cases pick up the restyle through the updated synthetic Coach fixture. Strict OpenSpec validation, traceability (77 requirements), artifact word limits and `git diff --check` passed. Build and test suites were not rerun locally.

## Round 2

Reviewed: cf843ce80571
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed

### F5 Edition progress test does not wait for stored progress

Severity: critical

`src/ui/views/Coach.test.ts:42–51,57–64` waits for the Coach links or the selected button and immediately asserts `1 / 1 тем`. Both wait conditions can succeed before `readDone` completes the exercise-state transactions (`src/ui/demo/program.ts:58–63`, `src/ui/demo/progress.ts:14–25`, `src/storage/db/store.ts:686–695`). The buttons can still display `0 / 1 тем` at that point, especially after `resetApp` clears the in-memory progress. Wait for both rendered counts along with the selected state on each mount.

### Notes

Reviewed the whole current diff against `origin/main` at commit `f0e4fb4295700d06dbee19d5b56a9e76a30887a5`. The Coach hover test checks each step; the edition test now distinguishes the two edition counts; the checklist scenario is demo-only; the selected label uses the shared utility. Strict OpenSpec validation, traceability (77 requirements) and `git diff --check` passed. Tests were not rerun in this review.

## Round 3

Reviewed: 6bd623f366f4
Verdict: approved

- F5: fixed

### Notes

Reviewed the whole diff against `origin/main` at commit `b8db2e6511f7167045b01d5f49cb13b5af5ca7fe`. The edition test waits for both displayed counts and the selected edition on initial mount, after switching and after remounting. No new findings. Strict OpenSpec validation, traceability (77 requirements) and `git diff --check` passed. Tests were not rerun in this review.

## Round 4

Reviewed: 5d3fbf1c07d9
Verdict: changes requested

### F6 Completed exercise chip assertion races the stored progress read

Severity: critical

`src/ui/views/Coach.test.ts:271–274` waits for the extra-drills note and immediately checks the completed Murphy chip. The note uses the mapped drill totals (`CoachToday.vue:80–82`), which render from library data while `readDone` is still awaiting exercise states (`demo/program.ts:58–63`, `demo/progress.ts:14–25`). If the poll sees the note first, the chip still says «не сделано» and the test fails. Wait for both the note and the completed chip in `vi.waitFor`.

### Notes

A replacement reviewer took this round after the previous reviewer reached its usage limit. Reviewed the whole diff against `origin/main` at commit `46319571af2567c7de433c05b0b6cec135e1fa09`. The Prettier check now passes. Strict OpenSpec validation, traceability (77 requirements), `git diff --check`, and one run of `pnpm test src/ui/views/Coach.test.ts` (8 tests) passed. The unit test race was identified from the asynchronous read and the test's wait condition.

## Round 5

Reviewed: 36ff117f7c1d
Verdict: approved

- F6: fixed

### Notes

Reviewed the whole diff against `origin/main` at commit `6a03f68b63e0169cf7eceb2fec36b89a6bcd0304`. The test waits for both the extra-drills note and the completed Murphy chip before remounting. The eight Coach unit tests and `git diff --check` passed.

## Round 6

Reviewed: a48a8ec6ff20
Verdict: approved

### Notes

Reviewed the whole diff against `origin/main` at commit `f2610bf2412e99c0fc637dfcc7542caeba7ddf0f`. The archive preflight reproduced a null match at `Coach.test.ts:163` when the notice to add Golitsynsky rendered before the saved lead progress. The test now waits for the notice and pass status together on Today and Topics, and for all three Topics assertions after import. All eight Coach unit tests and `git diff --check` passed in this review.
