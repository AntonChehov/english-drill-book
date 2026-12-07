# Study delta

## ADDED Requirements

### Requirement: PLAY-022 Correct an item's key

A checked item SHALL have a secondary key menu reachable by keyboard and screen reader. «Мой ответ верный» SHALL add the checked answer as a variant. «Исправить ключ» SHALL replace the key. The app SHALL regrade earlier checks of the item and use the correction for future checks. A done exercise SHALL stay done. Corrections SHALL be stored locally and included in progress export, identified by edition, exercise and item, with only the learner's own text.

#### Scenario: A previous check has a manual verdict

- **GIVEN** a check has a manual verdict for the item
- **WHEN** the learner saves a key correction for that item
- **THEN** the manual verdict still applies to that check
- **AND** undoing it reveals the verdict under the corrected key

#### Scenario: Saving a correction fails

- **WHEN** the browser refuses to save an edited key
- **THEN** the prior key and progress stay in effect
- **AND** the editor keeps the learner's text and offers a retry
