# Spec Delta

## Purpose

What the learner is offered to do on opening the app.

## MODIFIED Requirements

### Requirement: PROG-013 One active program

Exactly one program SHALL be active at a time. With no active program, Today SHALL offer the units of the added books directly. With no books added there SHALL be no program and Today SHALL show only the offers of PROD-002.

#### Scenario: The demo program is active with the demo books

- **GIVEN** the demo books are stored
- **WHEN** Today is shown, also after a reload
- **THEN** the demo program's goal and today cards are shown above the book cards

#### Scenario: Own books only

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown
- **THEN** its units are listed with their done counts, with no goal card and no today card

#### Scenario: The demo removed beside an own book

- **GIVEN** the demo and an own book are stored
- **WHEN** the demo is removed
- **THEN** the goal and today cards are gone and the own book's units stay

#### Scenario: No books, no program

- **GIVEN** a clean browser
- **WHEN** Today is shown
- **THEN** there is no goal card and no today card, only the offers of PROD-002
