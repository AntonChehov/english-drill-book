# Spec Delta

## Purpose

What a pack must satisfy before the app uses it, and how the demo books become packs.

## ADDED Requirements

### Requirement: PACK-007 Removing the demo

The demo SHALL be removable with «Убрать демо», after an inline two-step confirmation (PROD-009). It SHALL erase the demo packs and the progress made on them; own books and their progress SHALL stay.

#### Scenario: The question

- **WHEN** the learner presses «Убрать демо»
- **THEN** in its place it asks «Убрать демо и его прогресс?» with «Да, убрать» and «Отмена», and the focus is on «Отмена»

#### Scenario: Cancelled

- **GIVEN** the question is shown
- **WHEN** the learner presses «Отмена» or Escape
- **THEN** nothing is erased and the focus returns to «Убрать демо»

#### Scenario: Confirmed

- **GIVEN** the demo has attempts, drafts, a focus topic and a page zoom, and an own book has attempts
- **WHEN** the learner presses «Да, убрать»
- **THEN** the demo packs, their attempts, derived state, drafts, the demo program's focus topic and the demo books' page zoom are erased
- **AND** the own book and its attempts stay

#### Scenario: After a reload

- **GIVEN** the demo was removed and no own book is stored
- **WHEN** the page is reloaded
- **THEN** Today shows the offers of a clean start

#### Scenario: Another tab

- **GIVEN** another tab shows a demo unit
- **WHEN** the demo is removed and that tab regains focus
- **THEN** it shows the unit as unavailable and writes nothing

#### Scenario: The write is refused

- **GIVEN** the browser refuses the write
- **WHEN** the learner confirms the removal
- **THEN** nothing is erased and the demo's card says the demo could not be removed
