# Proposal

## Why

Study currently treats an exercise with a model answer as free writing: the learner can reveal the model, but must find every difference by hand. Add feedback for connected text in demo and own books.

## What Changes

- **CHK-010 / CHK-011:** compare normalised words against the model with a longest-common-subsequence diff. Accept equivalent contractions and optional model words; mark missing and extra words in reading order.
- **PLAY-012:** keep one multiline field, add «Проверить» and show a result distinguishable by labels and decoration as well as colour. Restore the checked result on reopen and clear it on edit using the existing draft and attempt flow.
- Preserve explicit model reveal and manual completion. Exercises without a model remain open and unchecked; item exercises and item-key editing are unchanged.
- Use `spec-driven`: this crosses grading, Study and persistence tests. No schema or storage migration. Export/import UI and the extracted-key review queue are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `answer-checking`: add connected-text alignment and verdicts.
- `study`: replace the temporary open-exercise fallback for connected text with a checked text exercise.

## Impact

Domain checking and attempt/view derivation, Study actions and component, and synthetic fixtures and tests. Existing packs already distinguish `text` and `open`; existing attempts can represent a single `text` result. No runtime dependency.
