# Design

## Context

Packs already have separate `text` (with `model`) and `open` types. Study renders both as free writing. Attempts already support a `text` answer and result under the same key.

## Goals / Non-Goals

**Goals:** Grade connected text locally, render an accessible word diff and preserve the established Study lifecycle.

**Non-Goals:** New storage format, item-key editing for connected text, a parser change, or new dependencies.

## Decisions

- **Alignment.** Reuse the checker’s word normalisation rules while keeping display spans. Align token sequences by LCS, using optional model spans as zero-cost skips and allowing supported contraction readings rather than trying a Cartesian product of expanded texts. Choose an alignment with the fewest unmatched words across readings; use stable left-to-right tie-breaking. A replacement is a missing model word and an extra learner word. Keep original learner words in order, mapping expanded tokens back to their original word; when only part of an expansion differs, label that difference without duplicating the learner word. Do not change item grading or report `near` for connected text.
- **Bounded work.** Use the existing contract limits (5,000 model and 10,000 answer characters); reject a longer answer before alignment or creating a new check attempt, with a visible notice and without truncating the draft. Use compact alignment state, no expanded-text enumeration. Exercise the largest permitted inputs without a flaky wall-clock assertion.
- **Attempts and rendering.** Record one `check` attempt with the original answer and `ok` or `bad` under `text`; only a successful check completes an unfinished exercise. Derive the diff from the checked answer and model, not storage columns or the draft. Reuse the existing kept-attempt and draft paths, including retry on write failure. Show a result only for the corresponding unchanged answer. Restore it after reopening, keep manual completion and model reveal, and never regrade old reveal or mark-done attempts.
- **Study.** Give checked text its own view state but reuse the multiline field and existing actions where applicable. Mark extra and missing words with different decoration and visible Russian labels, not just colour; announce the verdict through the existing live region. Open exercises remain unchecked.

## Risks / Trade-offs

- C-04/C-05: cover checking offline, reopening and editing with the existing attempt format and no migration.
- C-06/C-08: keep alignment bounded, lazy for the displayed result and pure in `src/domain`; retain the existing item-checker budget and verify with CI and scoped tests.
- C-07/C-10/C-11: use keyboard and accessibility checks, deterministic matcher and persistence tests, and trace the IDs in the delta specs. Fixtures must be original (C-01). No dependency changes (C-12).
