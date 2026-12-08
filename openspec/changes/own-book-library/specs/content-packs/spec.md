## MODIFIED Requirements

### Requirement: PACK-005 Own-book edition and PDF selection

The learner SHALL pick an edition and select their own PDF: Essential Grammar in Use (4th), English Grammar in Use (4th), or Golitsynsky (9th). Golitsynsky SHALL require two PDFs, the exercises and the keys. The app SHALL keep the learner's saved selection as references to the original files on the device. Saving a selection SHALL leave the added books and their progress unchanged. The edition selector and installed Murphy books SHALL show «Базовый уровень» for Essential and «Средний уровень» for English. The selected edition and installed Murphy books SHALL also use red and blue level labels, respectively. The form SHALL use the app's control styles, with separate rows for the required files and their chosen names, visible focus and clear primary and secondary actions. The selector SHALL offer only editions without a stored pack. The form SHALL update when a pack is added or removed and explain when all supported editions are already added.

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

