# Spec Delta

## MODIFIED Requirements

### Requirement: PACK-005 Own-book edition and PDF selection

The learner SHALL pick an edition and select their own PDF: Essential Grammar in Use (4th), English Grammar in Use (4th), or Golitsynsky (9th). Golitsynsky SHALL require two PDFs, the exercises and the keys. The app SHALL keep the learner's saved selection as references to the original files on the device. Saving a selection SHALL leave the added books and their progress unchanged.

#### Scenario: Complete selection after reload

- **GIVEN** the learner chose all required files for an edition
- **WHEN** they save the selection, reload Today and reopen the form
- **THEN** the edition and the selected files are shown, with an option to read and add Golitsynsky or an explanation that study from the Murphy files is not available yet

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
