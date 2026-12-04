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

## ADDED Requirements

### Requirement: DOC-007 Restore access to the book file

When the browser requires access to the saved Golitsynsky exercise PDF to be granted again, the panel SHALL show one button that asks for it. Exercises, checking and progress SHALL work in the meantime.

#### Scenario: Access restored in place

- **GIVEN** the browser requires permission again for the saved exercise PDF
- **WHEN** the learner activates «Разрешить доступ к PDF» and grants read access
- **THEN** the current unit's pages appear without a reload or a new import
- **AND** the current answers and progress are kept

#### Scenario: Access declined

- **WHEN** the learner declines permission or dismisses the browser prompt
- **THEN** Study stays usable and the panel still offers the access button
