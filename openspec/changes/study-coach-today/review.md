## Round 1

Reviewed: 162b952709a5
Verdict: changes requested

### F1 Show lead-only passes before the drill book is added

Severity: critical

`src/domain/programs/coach.ts:25–48` marks a row as passed without drills only if an exemption is already stored and it has installed drill links. Finish a mapped Murphy unit with only Murphy installed: Topics shows a plain pass and Today omits the row from its recommendations. PROG-016 requires the lead-only status and consolidation recommendation for a mapped topic, not just after installation. Derive this status from the presence of a reviewed mapping and the drill book's absence, or from the recorded exemption once it is installed; keep reviewed empty rows distinct.

### F2 Show optional drill progress in Topics

Severity: critical

`src/ui/components/CoachTopics.vue:34–39` caps the drill count at the threshold, which is zero for an exempt row. Pass a mapped unit before import, add Golitsynsky and finish one of its suggested drills: the link says it is done but the topic still says `практика 0 из 0`. PROG-008 requires done counts for Coach topics. Show completed out of available for optional practice without making it a passing condition.

### F3 Verify the rendered Coach in both themes

Severity: critical

`e2e/a11y.spec.ts:23–50` and `e2e/screenshots.spec.ts:31–63` cover clean or demo states only; neither installs a Murphy pack. The green axe and screenshot jobs therefore never inspect the new Coach on Today or Topics (C-07, C-18). Use synthetic installed packs to scan both screens and capture their actual changed states in both themes.

### F4 Exercise the approved Coach flows end to end

Severity: minor

`e2e/coach.spec.ts:35–86` gives each edition one unit, focuses the only topic and only reads a drill href. It cannot detect choosing the wrong focus, selecting a passed focus, routing to the wrong exercise, or a formerly passed unit becoming required practice. The storage test never renders the exemption, and the component tests do not cover refused writes. Cover the missing cases in tasks 2.2–3.2 with multiple synthetic units, a refused write and retry, actual keyboard navigation to a drill, and a learner-visible pass and credit flow across import and reload. The existing `e2e/today.spec.ts` covers the shared checklist's local-day rollover.

### F5 Persist the exemption snapshot once per import

Severity: minor

`src/storage/db/store.ts:373–392` puts the entire growing exemption record once up front and again for each lead exercise, even when none of those callbacks changes it. This adds hundreds of redundant IndexedDB requests and structured clones to the first drill-book import with two Murphy editions. Keep the same atomic transaction and write the result once, after the last state read (or immediately when there is no lead work).

### Notes

The diff keeps the demo program separate and resolves drill links through the installed book's actual unit IDs. The numeric inventory check found 115 + 145 disjoint rows, 16 weaker matches and 109 reviewed empty rows; all row IDs and drill ranges checked out. The thematic quality of the numeric joins was not independently verified against external books or projects.

PR #59, run `48244386468`, reports success for static, unit, build, all browser shards, Lighthouse and screenshots at `d70a70f2449944a3fd058a44d17f032fe8c6d2dd`. The build reports 72.29 kB JS and 3.17 kB CSS gzip; the unit coverage and checker-speed steps took 33 s and 4 s; Chromium ran the Coach scenario successfully in 1.8 s. The merge evidence job was skipped on the draft; final evidence still needs the requirement IDs in the PR description and the current-head comparisons. No local suite or manual browser run; browser behavior was reviewed through the implementation and CI tests.

## Round 2

Reviewed: f6f76a5bf932
Verdict: approved

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed
- F5: fixed

### Notes

Reviewed the whole diff against `origin/main` at `93bc67d2c8e1a9cb79aa6fcdd8a86e59607ae956`. The approved artifacts and numeric maps are unchanged. Today and Topics now distinguish a mapped lead-only pass from an empty mapping and show actual optional drill progress. Initial installation writes the exemption snapshot once, after the last state read in the same transaction.

Browser coverage now exercises choosing between topics, a refused focus write and retry, keyboard links from both screens, and manual credit surviving the import and reload. Axe and screenshot cases render Coach on both screens in both themes. The implementer reported 26 focused unit and component tests, two Coach browser tests, four axe cases and eight screenshot cases passing. CI evidence from round 1 is for the earlier commit; final evidence still needs a run on the published head. No local suites rerun as part of this review.
