# Spec Delta

## MODIFIED Requirements

### Requirement: PROD-002 First launch

On first launch with no data the app SHALL open Today, which offers equally, each with one action, «Попробовать демо» and «Добавить свою книгу». Once an own book is added, the demo SHALL never be offered again. A demo added earlier SHALL stay beside own books and SHALL be removable (PACK-007). While only the demo is added, «Добавить свою книгу» SHALL stay visible.

#### Scenario: Own books not yet possible

- **GIVEN** a browser cannot select read-only references to local files
- **WHEN** Today is shown
- **THEN** the own-books card explains in Russian which browsers support the action
- **AND** the demo remains available under the existing library rules

#### Scenario: The demo only

- **GIVEN** the demo is the only added set of books and the browser supports the file picker
- **WHEN** the learner activates «Добавить свою книгу» on Today
- **THEN** the edition and PDF selection form opens on Today

#### Scenario: An own book stored

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown, or the address of a demo unit is opened
- **THEN** no card or message offers the demo, and the demo address says the unit is not found

#### Scenario: A demo added earlier

- **GIVEN** the demo and an own book are stored
- **WHEN** Today is shown
- **THEN** both books' cards are shown, with «Убрать демо» on the demo's
