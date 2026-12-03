# Spec Delta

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
