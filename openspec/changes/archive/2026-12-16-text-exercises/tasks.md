# Tasks

## 1. Connected-text grading

- [x] 1.1 Implement the pure normalised word alignment (owner core). Add `@req CHK-010` and `@req CHK-011` tests for equivalent contractions, optional words, repeated words, replacements, mixed results in order and inputs at the contract limits.
- [x] 1.2 Create and derive the `text` check using the existing attempt shape. Test correct completion, a wrong check after completion, and old reveal and mark-done attempts; do not add a migration or a persisted diff.

## 2. Study

- [x] 2.1 Wire the text check into Study, with the existing blank-input and storage-failure paths and a notice for oversize answers. Render the decorated, labelled diff and announce the verdict. Update the `@req PLAY-013` fallback assertions to leave only genuinely open exercises unchecked. Cover the text view, invalidated result and retained manual completion with `@req PLAY-012` tests.
- [x] 2.2 Exercise the connected-text check with keyboard input and offline reopen using original fixture content. Verify the saved attempt restores the diff, editing clears it, and a new check judges the edited draft (`@req PLAY-006`, `@req PLAY-012`).
