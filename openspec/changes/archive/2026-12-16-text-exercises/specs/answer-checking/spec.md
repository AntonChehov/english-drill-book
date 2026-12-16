## ADDED Requirements

### Requirement: CHK-010 Connected-text comparison

A `text` exercise SHALL be compared word by word with its `model` using a longest-common-subsequence diff over normalised words. A contraction and its expansion are equal. Words inside `(…)` in the model are optional.

#### Scenario: A repeated word beside an optional phrase

- **GIVEN** the model is `I’ll (certainly) stay here` and the answer is `I will stay stay here`
- **WHEN** the answer is checked
- **THEN** only one `stay` is marked extra; the omitted `certainly` is not marked missing

### Requirement: CHK-011 Connected-text result

The result SHALL list the learner's words in order, marking extra ones, and insert missing model words at their positions. The exercise is `ok` when nothing is missing and nothing is extra.

#### Scenario: A substitution between matching words

- **GIVEN** the model is `We go home` and the answer is `We run home`
- **WHEN** the answer is checked
- **THEN** `go` is marked missing and `run` is marked extra between `We` and `home`, and the answer is not `ok`
