# Pages delta

## MODIFIED Requirements

### Requirement: DOC-001 The pages of a unit

The pages panel SHALL show the pages the pack gives for the current unit or exercise, rendered from the book's file, in order, scrolling vertically.

#### Scenario: The unit's own pages

- **WHEN** unit 3 of the demo course is opened
- **THEN** the panel shows the pages of unit 3 and of no other unit, in the book's order

#### Scenario: To the exercise

- **WHEN** the learner presses the number of an exercise
- **THEN** the pages scroll to the page on which that exercise starts

#### Scenario: Quickly

- **WHEN** a unit is opened with the book already fetched
- **THEN** its first page is visible within 2 seconds

#### Scenario: Previously imported Golitsynsky offline

- **GIVEN** Golitsynsky was imported and its saved exercise PDF is readable
- **WHEN** the learner reloads offline and opens a unit
- **THEN** the panel shows the ordered, distinct exercise PDF pages referenced by the unit's exercises
- **AND** activating an exercise number scrolls to its first page in the exercise PDF, even when its key is on a different page in the key PDF

#### Scenario: Previously imported Murphy offline

- **GIVEN** a Murphy edition was imported and its saved PDF is readable
- **WHEN** the learner reloads offline and opens a unit
- **THEN** the panel renders the unit's referenced pages from the saved file
- **AND** activating an exercise number scrolls to its exercise page, even when the key is elsewhere in the same file
