# Spec Delta

## Purpose

The window every screen of the app lives in: navigation that stays in one window, a stable address for every view, and a defined outcome for addresses that lead nowhere.

## MODIFIED Requirements

### Requirement: PROD-002 First launch

On first launch with no data the app SHALL open Today, which offers equally «Попробовать демо», with one action, and the learner's own books. Once an own book is added, the demo SHALL never be offered again. A demo added earlier SHALL stay beside own books and SHALL be removable (PACK-007).

#### Scenario: Own books not yet possible

- **GIVEN** a clean browser
- **WHEN** Today is shown
- **THEN** it shows two cards of equal weight: one offering «Попробовать демо», the other saying in one line that own books come with the next update, with no button

#### Scenario: An own book stored

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown, or the address of a demo unit is opened
- **THEN** no card or message offers the demo, and the demo address says the unit is not found

#### Scenario: A demo added earlier

- **GIVEN** the demo and an own book are stored
- **WHEN** Today is shown
- **THEN** both books' cards are shown, with «Убрать демо» on the demo's
