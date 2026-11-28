# Spec Delta

## ADDED Requirements

### Requirement: PACK-005 Own-book edition and PDF selection

The learner SHALL pick an edition and select their own PDF: Essential Grammar in Use (4th), English Grammar in Use (4th), or Golitsynsky (9th). Golitsynsky SHALL require two PDFs, the exercises and the keys. The app SHALL keep the learner's saved selection as references to the original files on the device. Saving a selection SHALL leave the added books and their progress unchanged.

#### Scenario: Complete selection after reload

- **GIVEN** the learner chose all required files for an edition
- **WHEN** they save the selection, reload Today and reopen the form
- **THEN** the edition and the selected files are shown with an explanation that study from these files is not available yet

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
