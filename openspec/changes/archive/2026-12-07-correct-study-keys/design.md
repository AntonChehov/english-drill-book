# Design

## Decisions

- Add a key-correction event to the existing append-only progress log. Use the stable edition pack ID, exercise ID and item ID for matching across pack rebuilds. Each event records an add or replace operation and one learner-entered answer. Keep event ordering and identity consistent with checks and overrides. Extend the export schema with this event while accepting files written before the change. Reusing the log gives correction writes the existing transaction, cross-tab notification and pack-scoped cleanup.
- Build the effective key in the domain. Add uses the checked answer from the recorded attempt. Replace takes a new, explicit answer from an empty editor. Treat correction text as a literal and use the current checker for normalisation and scoring. Apply the same effective key to checking and single-item reveal. Leave the installed pack and its extracted key untouched.
- Rebuild the derived state of an exercise with corrections by replaying its history against the installed exercise. On each correction, regrade recorded automated results for that item and recompute completion. Preserve manual verdicts and completion already earned at the time of the correction. Use the same projection for the exercise rows and progress counts. Retain the current cache path for exercises without corrections. Invalidate corrected projections when the pack changes and publish a correction only after its transaction commits.
- Use a labelled icon button next to a checked result and an inline editor. Keep focus and error handling consistent with the existing Study controls. Keep the draft and allow retry after a failed write.

## Verification

- C-01 and C-05. Use original fixtures. Check schema compatibility with old exports and validate a correction event containing only learner text. Verify an existing on-device attempt log and its derived state after upgrade, reload and a second-tab correction.
- C-08 and C-11. Test the pure key and replay logic, storage commit and accessible Study flow under PLAY-022. Use the existing checker and dependencies.
