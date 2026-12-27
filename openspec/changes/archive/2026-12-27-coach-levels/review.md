## Round 1

Reviewed: b7e37c89acf9
Verdict: changes requested

### F1 Coach settings are read when Coach is absent

Severity: critical

`src/ui/views/StartView.vue:24` now calls `useCoach()` even on a clean, demo-only or Golitsynsky-only profile. Previously the `hasCoach` condition gated the component that owned the composable. `src/ui/coach.ts:41–68` reads three IndexedDB settings on mount and again on focus, visibility and other-tab writes, even with no Murphy book. This adds reads outside Coach despite the approved design's “No new reads or writes” constraint. Keep the shared projection but gate the Coach reads and subscription on a supported book being present.

### F2 The B1 bar can show the threshold reached before it is earned

Severity: minor

`src/ui/components/ProgramGoal.vue:22–50` rounds text and bar width alike. With A1 and A2 complete and 77 of 86 B1 units done, the bar meets the 90% marker and reads 90%, but `coachGoal` correctly reports A2+ because the exact share is below 90%. Keep the unrounded bar width and distinguish a rounded value from the actual cutoff in the visible text.

### F3 The responsive test does not check the new goal placement

Severity: minor

`e2e/coach.spec.ts:104–128` checks the existing topic, checklist and book progress layout, but a half-width Murphy goal or one placed below the topic could still pass. Extend the existing layout assertions to cover the new PROG-006 contract: full width above the topic at desktop and phone widths.

### Notes

Vue 3.5, Pinia, Vite. The goal reuses reactive lead counts, keeps absent units in the denominator and leaves drills and demo progress separate. The domain cases cover 259 vs. 260 units and English unit 120 at B2. Review was static; no browser or test suite was run locally.

## Round 2

Reviewed: 29b58df7f781
Verdict: approved

- F1: fixed
- F2: fixed
- F3: fixed

### Notes

The Coach watcher starts settings reads only when a supported book is present and tears down its subscription on removal or unmount. The goal bar uses the exact share and the B1 text stays below 90% at 77 of 86. The desktop and narrow layout checks now assert full width and placement above the topic. No browser or test suite was run locally.
