## ADDED Requirements

### Requirement: PLAY-012 Text exercises

A `text` exercise SHALL show one multi-line field. After a check it SHALL show the diff (CHK-011) with extra and missing words distinguished by text decoration and label as well as colour.

#### Scenario: An edited draft after reopening

- **GIVEN** the learner checked a text answer and then edited it without checking again
- **WHEN** the learner reopens the unit
- **THEN** the edited draft is restored without showing the previous diff
- **AND** checking again shows the diff for the edited answer

## MODIFIED Requirements

### Requirement: PLAY-013 Open exercises

An `open` exercise SHALL show a field, a "show sample" action when the pack provides a sample, and a "mark as done" action.

#### Scenario: Writing freely

- **WHEN** the learner writes in an open exercise
- **THEN** no verdict is given, and the sample appears only when asked for

#### Scenario: Marked as done

- **WHEN** the learner marks the open exercise as done
- **THEN** it is done and counts in the unit's count

#### Scenario: A connected text, for now

- **WHEN** the exercise that asks for a connected text is shown
- **THEN** it is presented as a checkable text exercise (PLAY-012), not as an open exercise
