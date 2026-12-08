## MODIFIED Requirements

### Requirement: PROD-002 First launch

On first launch with no data the app SHALL open Today, which offers equally, each with one action, «Попробовать демо» and «Добавить свою книгу». Once an own book is added, the demo SHALL never be offered again. A demo added earlier SHALL stay beside own books and SHALL be removable (PACK-007). While no own book is stored, the add action on Today SHALL open the form in «Библиотека» directly. When at least one own book is stored, the add action SHALL be available through «Библиотека» only. The top navigation SHALL link to «Библиотека», which SHALL show added own books with links to study.

#### Scenario: Own books not yet possible

- **GIVEN** a browser cannot select read-only references to local files
- **WHEN** Today is shown before any own book is added
- **THEN** the own-books offer explains in Russian which browsers support the action
- **AND** the demo remains available under the existing library rules

#### Scenario: The demo only

- **GIVEN** the demo is the only added set of books and the browser supports the file picker
- **WHEN** the learner activates «Добавить свою книгу» on Today
- **THEN** «Библиотека» opens with the edition and PDF selection form ready to use

#### Scenario: An own book stored

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown, or the address of a demo unit is opened
- **THEN** no card or message offers the demo, and the demo address says the unit is not found
- **AND** the add action is absent from Today and can be reached through «Библиотека» when another edition is available

#### Scenario: A demo added earlier

- **GIVEN** the demo and an own book are stored
- **WHEN** Today is shown
- **THEN** both books' cards are shown, with «Убрать демо» on the demo's

