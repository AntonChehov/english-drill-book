## MODIFIED Requirements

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

