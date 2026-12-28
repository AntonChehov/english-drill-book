# Spec Delta

## ADDED Requirements

### Requirement: BOOK-004 Content-based location in complete Murphy copies

For complete, layout-compatible fourth editions of Essential Grammar in Use and English Grammar in Use, the app SHALL locate units, exercises and keys by content rather than fixed PDF page numbers. Page shifts SHALL preserve unit, exercise and item IDs, key pairing and the actual page locations used by Study.

#### Scenario: The keys shift independently

- **WHEN** a copy has an extra cover and another page inserted before the keys
- **THEN** the same answers receive the same verdicts as in the unshifted copy
- **AND** Study opens the corresponding theory and exercise pages after an offline reload

#### Scenario: Competing locations

- **WHEN** two plausible locations for the same exercise or key cannot be distinguished
- **THEN** the app refuses the copy and explains the ambiguity in Russian rather than guessing

### Requirement: PACK-006 Verification of a selected edition

The app SHALL require the profile's exact SHA-256 for each document unless the selected Murphy edition passes complete structural recognition. It SHALL validate the bytes actually imported and record their own digest and page count. Rejection SHALL explain the reason in Russian and preserve saved selections, installed books and progress.

#### Scenario: A saved choice changes on disk

- **WHEN** a recognised copy is replaced by a different edition before import
- **THEN** the app refuses the replacement even if its name is unchanged

#### Scenario: A misleading copy

- **WHEN** the title matches but the PDF lacks a text layer or its numbered structure is incomplete or incompatible
- **THEN** the app distinguishes missing text from structural mismatch and does not replace the saved choice
