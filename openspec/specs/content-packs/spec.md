# content-packs Specification

## Purpose
What a pack must satisfy before the app uses it, and how the demo books become packs.

## Requirements

### Requirement: PACK-001 Validation of packs

Every pack, bundled or built from a file, SHALL be validated against `pack.schema.json` and the semantic rules of PACK-002 before it is stored or used. An error SHALL name the JSON path and the rule that failed.

#### Scenario: A valid pack

- **WHEN** each `*.valid.json` pack example of the contract is validated
- **THEN** it is accepted

#### Scenario: A schema error is located

- **GIVEN** a pack whose second unit has no `title`
- **WHEN** it is validated
- **THEN** it is refused with the path `/units/1` and the rule `required`

#### Scenario: Several errors

- **GIVEN** a pack with an error in two different exercises
- **WHEN** it is validated
- **THEN** both are reported, each with its own path

#### Scenario: The validator and the schema agree

- **GIVEN** any pack example of the contract, valid or invalid
- **WHEN** it is validated by the app and by a general JSON Schema validator
- **THEN** the app reports a schema error exactly when the general validator refuses the pack
- **AND** an example that breaks only a semantic rule passes the general validator and is refused by the app with that rule

#### Scenario: The demo books are validated too

- **WHEN** the demo books are read
- **THEN** each pack passes validation before it is shown

### Requirement: PACK-002 Semantic rules

Beyond the schema a pack SHALL satisfy: (1) unit IDs are unique in the pack, exercise IDs are unique in the pack, item IDs are unique in their exercise; (2) the `accept` of every item builds a valid key (CHK-002); (3) for an item with `choices`, at least one choice is accepted by the key.

#### Scenario: A repeated unit ID

- **GIVEN** a pack with two units of ID `3`
- **WHEN** it is validated
- **THEN** it is refused with the path of the second unit's `id` and the rule `unique-unit-id`

#### Scenario: A repeated exercise ID in another unit

- **GIVEN** a pack whose units 1 and 2 both have an exercise `1.1`
- **WHEN** it is validated
- **THEN** it is refused with the rule `unique-exercise-id`

#### Scenario: Item IDs repeat across exercises

- **GIVEN** a pack whose every exercise numbers its items from 1
- **WHEN** it is validated
- **THEN** it is accepted

#### Scenario: A repeated item ID in one exercise

- **GIVEN** an exercise with two items of ID `2`
- **WHEN** the pack is validated
- **THEN** it is refused with the rule `unique-item-id`

#### Scenario: A key that cannot be built

- **GIVEN** an item with the pattern `she (is late`
- **WHEN** the pack is validated
- **THEN** it is refused with the path of that pattern and the rule `invalid-key`

#### Scenario: Choices none of which is right

- **GIVEN** an item with the choices `a` and `an` and `accept` of `the`
- **WHEN** the pack is validated
- **THEN** it is refused with the rule `no-accepted-choice`

### Requirement: PACK-003 The demo book

The demo book SHALL be added with one action and SHALL need no file from the learner. It SHALL need a network connection when it is added and when its pages are shown; it is not kept for offline use.

#### Scenario: One action

- **GIVEN** a visitor on the start screen
- **WHEN** they press "Попробовать демо"
- **THEN** the demo course and the demo drill book are listed with their units and the number of exercises of each
- **AND** no file was asked for

#### Scenario: What was read is what was written

- **WHEN** the demo books are read
- **THEN** every unit, exercise, item and key of their source is in the packs, with the IDs printed in the books

#### Scenario: Found by content

- **GIVEN** the text of a demo book with two empty pages put in front
- **WHEN** it is read
- **THEN** the pack is the same except that every page range is two pages later

#### Scenario: Only the app's own origin

- **WHEN** the demo is added
- **THEN** every request goes to the app's own origin

#### Scenario: The demo cannot be loaded

- **GIVEN** the request for a demo book fails
- **WHEN** the visitor presses "Попробовать демо"
- **THEN** the reason is explained in Russian where the demo was being added, with a way to try again
- **AND** no browser dialog appears and the rest of the screen stays usable

#### Scenario: A file that is not the demo book

- **GIVEN** the file fetched for a demo book differs from the one published with the app
- **WHEN** the visitor presses "Попробовать демо"
- **THEN** the file is refused as damaged or of another version before it is read, and nothing of it is shown

#### Scenario: Trying again

- **GIVEN** the demo could not be loaded and the network is back
- **WHEN** the visitor tries again
- **THEN** the demo is added without reloading the page

#### Scenario: The first screen stays light

- **WHEN** the start screen is loaded and nothing is pressed
- **THEN** no file of the PDF library and no demo book is requested

### Requirement: PACK-004 What the pack says to the learner

A pack MAY carry, in the language of the interface, what the book says to the learner: a unit's `title` and `theory` (plain paragraphs; a span marked `*…*` is in the language being learned) and an exercise's `help` (what to do, 1 to 1000 characters, on any kind). The demo packs SHALL carry all three for every unit and exercise; the exercises' material, the books' titles and pages SHALL stay in English. A stored demo pack of an earlier version SHALL be read again.

#### Scenario: The fields are accepted

- **GIVEN** a pack whose unit has a `theory` and whose exercises of each kind have a `help`
- **WHEN** it is validated
- **THEN** it is accepted

#### Scenario: A help too long

- **GIVEN** an exercise whose `help` is 1001 characters
- **WHEN** the pack is validated
- **THEN** it is refused with the path of that `help` and the rule `maxLength`

#### Scenario: The demo packs carry the texts

- **WHEN** the demo books are read
- **THEN** every unit of both packs has a Russian title and a `theory`, and every exercise a `help`, as `demo/<book>.pack.json` states them
- **AND** the prompts and the keys of the items are the English ones printed in the books

#### Scenario: The books are unchanged

- **WHEN** the demo books are built from sources with the Russian texts
- **THEN** the PDFs are byte for byte the ones published before, and their hashes in `documents.json` are the same

#### Scenario: A pack of the earlier version

- **GIVEN** the demo packs stored by the app at version `1.0.0`, with attempts on exercise 1.1
- **WHEN** the app is opened with the version `1.1.0` demo
- **THEN** the demo books are read again from the published PDFs and the packs carry the Russian texts
- **AND** the attempts on exercise 1.1 are still there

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

### Requirement: PACK-005 Own-book edition and PDF selection

The learner SHALL choose a supported edition and its own PDF files. Saved selections SHALL reference the original device files, without changing added books or progress. The selector SHALL offer only editions without a stored pack. The form SHALL update when a pack is added or removed and explain when all editions are added. Edition levels and controls SHALL be presented as in the scenarios below.

#### Scenario: Supported editions and levels

- **GIVEN** the edition selector or an installed Murphy book is shown
- **THEN** the supported editions are Essential Grammar in Use (4th), English Grammar in Use (4th), and Golitsynsky (9th)
- **AND** Essential Grammar in Use (4th) is labelled «Базовый уровень» in the selector and on the installed book
- **AND** English Grammar in Use (4th) is labelled «Средний уровень» in the selector and on the installed book
- **AND** the selected edition and installed Murphy books show red and blue level labels respectively
- **AND** Golitsynsky (9th) requires both the exercises and the keys PDFs

#### Scenario: File selection controls

- **GIVEN** the form is shown
- **THEN** it uses the app's control styles and separate rows for each required file and its chosen name
- **AND** focus is visible and primary and secondary actions are clear

#### Scenario: Complete selection after reload

- **GIVEN** the learner chose all required files for an edition that is not installed
- **WHEN** they save the selection, reload and reopen the form
- **THEN** the edition and the selected files are shown, with an option to read and add the selected edition

#### Scenario: A required file is missing

- **GIVEN** only the exercises or only the keys were chosen for Golitsynsky
- **WHEN** the learner tries to save the selection
- **THEN** the form indicates the missing file and any previously saved selection remains unchanged

#### Scenario: A selection cannot be saved

- **GIVEN** the learner chose all required files
- **WHEN** IndexedDB refuses the save
- **THEN** the form reports the failure in Russian and allows a retry
- **AND** any previously saved selection remains unchanged

#### Scenario: Clear a saved selection

- **GIVEN** a selection for an available edition is saved
- **WHEN** the learner clears it and reloads the Library
- **THEN** the form no longer shows a saved selection
- **AND** the original files, added books and progress remain unchanged

#### Scenario: Added and missing editions

- **GIVEN** an edition is installed, even if its pack cannot be read, and another edition only has a saved file selection
- **WHEN** the learner opens the form
- **THEN** the installed edition is absent and the saved edition remains available
- **WHEN** the saved edition is successfully added
- **THEN** it disappears from the choices without refreshing the page
- **AND** if its pack is later removed, the edition is offered again

### Requirement: PACK-005 Local Golitsynsky pack construction

The app SHALL build a pack, keys included, on the device from the learner's verified Golitsynsky 9th-edition exercise and key PDFs. It SHALL validate the pack before storage. A successful import SHALL add the book to the library and retain references to its two PDF files. A failed import SHALL leave the saved selection, added books and progress intact.

#### Scenario: A saved file changes before import

- **GIVEN** the learner saved a matching exercise and key PDF
- **WHEN** one file changes before the learner starts the import
- **THEN** the app identifies the mismatching role and adds nothing

#### Scenario: The form selection changes after import

- **GIVEN** the learner imported Golitsynsky successfully
- **WHEN** they clear the form selection or save a different edition and reload
- **THEN** the added Golitsynsky pack and both of its file references remain available

### Requirement: PACK-005 Local Murphy pack construction

The app SHALL build and validate a pack, keys included, on the device from the learner's verified Essential Grammar in Use (4th) or English Grammar in Use (4th) PDF. A successful import SHALL add that edition to the library and retain a reference to its PDF. A failed import SHALL leave the saved selection, added books and progress intact.

#### Scenario: A saved file changes before import

- **GIVEN** the learner saved a matching Murphy PDF
- **WHEN** the file no longer matches the edition at import
- **THEN** the app reports the mismatch and adds nothing

#### Scenario: Importing the same edition again

- **GIVEN** the learner completed an exercise in an imported Murphy book
- **WHEN** the learner reloads the app and tries to add the same edition
- **THEN** the edition is absent from the choices and the library has one entry for it
- **AND** opening the completed exercise shows its progress intact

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
