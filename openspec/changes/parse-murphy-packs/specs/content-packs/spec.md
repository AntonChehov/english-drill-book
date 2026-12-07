# Content packs delta

## MODIFIED Requirements

### Requirement: PACK-005 Own-book edition and PDF selection

The learner SHALL pick an edition and select their own PDF: Essential Grammar in Use (4th), English Grammar in Use (4th), or Golitsynsky (9th). Golitsynsky SHALL require two PDFs, the exercises and the keys. The app SHALL keep the learner's saved selection as references to the original files on the device. Saving a selection SHALL leave the added books and their progress unchanged.

#### Scenario: Complete selection after reload

- **GIVEN** the learner chose all required files for an edition
- **WHEN** they save the selection, reload Today and reopen the form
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

- **GIVEN** a selection is saved
- **WHEN** the learner clears it and reloads Today
- **THEN** the form no longer shows a saved selection
- **AND** the original files, added books and progress remain unchanged

## ADDED Requirements

### Requirement: PACK-005 Local Murphy pack construction

The app SHALL build and validate a pack, keys included, on the device from the learner's verified Essential Grammar in Use (4th) or English Grammar in Use (4th) PDF. A successful import SHALL add that edition to the library and retain a reference to its PDF. A failed import SHALL leave the saved selection, added books and progress intact.

#### Scenario: A saved file changes before import

- **GIVEN** the learner saved a matching Murphy PDF
- **WHEN** the file no longer matches the edition at import
- **THEN** the app reports the mismatch and adds nothing

#### Scenario: Importing the same edition again

- **GIVEN** the learner completed an exercise in an imported Murphy book
- **WHEN** the learner imports the same edition again and opens that exercise
- **THEN** the library has one entry for the edition and the exercise keeps its progress
