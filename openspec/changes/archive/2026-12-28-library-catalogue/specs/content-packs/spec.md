# Spec Delta

## ADDED Requirements

### Requirement: BOOK-001 Library catalogue

Library SHALL show each eligible book's title, author, edition and state: «Не добавлена», «Добавлена» or «Требует внимания». A readable pack SHALL retain its Study links and progress. The demo SHALL follow PROD-002.

#### Scenario: An unreadable pack is present

- **WHEN** Library finds an unreadable stored pack for a supported edition
- **THEN** that edition appears once as «Требует внимания», not as an import choice
- **AND** other books remain usable

#### Scenario: Only a file selection was saved

- **WHEN** files have been selected but no pack has been added
- **THEN** the edition is still «Не добавлена» and can be selected

### Requirement: BOOK-002 Select PDFs from the catalogue

The learner SHALL be able to choose a missing edition from the catalogue and select its PDF, or both exercise and key PDFs for Golitsynsky. The browser SHALL read the files locally without sending them over the network.

#### Scenario: Another edition has a saved selection

- **WHEN** the learner opens a different edition from the catalogue
- **THEN** the form targets the requested edition without reusing the saved files
- **AND** closing without saving leaves the previous selection intact

### Requirement: BOOK-014 Catalogue without persistent file references

Where the browser cannot keep file references, the catalogue SHALL offer only the eligible demo and explain in Russian that adding own books requires desktop Chrome or Edge.

#### Scenario: File selection is unavailable after an own book was added

- **WHEN** Library opens without file selection support and an own pack is already stored
- **THEN** the learner can still open readable stored books, with no new demo offer or unusable import controls
