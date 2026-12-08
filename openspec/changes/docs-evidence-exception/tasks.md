# Tasks

## 1. Narrow PR exemption

- [x] 1.1 Detect only nonempty README/how-it-works PR diffs, accounting for both paths of renames and incomplete lists. Add focused tests for eligible files, a moved source file, policy docs, app code and unknown/empty lists; run `pnpm exec vitest run scripts/pr-evidence.test.mjs`.
- [x] 1.2 Keep description sections, `Requirements: None` and freshness of the checked SHA; waive only OpenSpec change, review, archive, screenshots and metrics for eligible documentation. Add positive and negative evidence-check tests and run the focused test file.

## 2. Document the policy

- [x] 2.1 Amend C-14/C-18 in `docs/constitution.md` and the corresponding `docs/process.md` steps. Check their wording against the tests and run `pnpm exec prettier --check` on changed files.
- [x] 2.2 Run focused tests and the project's static check for the changed scripts, docs and OpenSpec artifacts. Verify that the policy PR itself takes the ordinary evidence path and that the previously approved README-only PR qualifies after this policy merges.
