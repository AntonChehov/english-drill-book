## MODIFIED Requirements

### Requirement: PROD-002 First launch

On first launch with no data the app SHALL open Today, offering demo and own-book actions equally. After adding an own book, the demo SHALL never be offered again; a previously added demo SHALL remain removable beside own books (PACK-007). While no own book is stored, the Today action SHALL open the Library form directly; otherwise the action SHALL be available only in Library. Top navigation SHALL link to Library, which SHALL show added own books with study links.

#### Scenario: Own books not yet possible

- **GIVEN** a browser cannot select read-only references to local files
- **WHEN** Today is shown before any own book is added
- **THEN** the own-books offer explains in Russian which browsers support the action
- **AND** the demo remains available under the existing library rules

#### Scenario: The demo only

- **GIVEN** the demo is the only added set of books and the browser supports the file picker
- **WHEN** the learner activates «Добавить свою книгу» on Today
- **THEN** «Библиотека» opens with the edition and PDF selection form ready to use

#### Scenario: First launch actions

- **GIVEN** no data is stored
- **WHEN** Today opens
- **THEN** «Попробовать демо» and «Добавить свою книгу» each need one action

#### Scenario: An own book stored

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown, or the address of a demo unit is opened
- **THEN** no card or message offers the demo, and the demo address says the unit is not found
- **AND** the add action is absent from Today and can be reached through «Библиотека» when another edition is available

#### Scenario: A demo added earlier

- **GIVEN** the demo and an own book are stored
- **WHEN** Today is shown
- **THEN** both books' cards are shown, with «Убрать демо» on the demo's

