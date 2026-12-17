## ADDED Requirements

### Requirement: DATA-007 Export file

The app SHALL export one JSON file valid against `export.schema.json` with all attempts, checklist ticks, settings and the learner's key corrections (their text, never the extracted key). It SHALL contain no book content, packs or file references. The learner SHALL save it themselves.

#### Scenario: Learner corrected an extracted key

- **WHEN** the learner exports after correcting an extracted key
- **THEN** the correction carries the learner's supplied text and not the previous key

### Requirement: DATA-008 Import merges progress

Import SHALL validate the file before writing. It SHALL add attempts by `id` without changing existing attempts, unite checklist ticks, and apply settings from the file only if the learner asks. Importing the same file twice SHALL change nothing the second time.

#### Scenario: A bad record follows a valid one

- **WHEN** the learner imports a file with valid records followed by an invalid record
- **THEN** the app reports an error and keeps none of the file

#### Scenario: The file contains progress for a book not yet added

- **WHEN** the learner imports a valid file before adding one of its books
- **THEN** the book is not installed by import, but its progress is kept and becomes available when the same book is added

### Requirement: DATA-009 Progress round trip

Export from one browser profile followed by import into an empty one with the same books and settings SHALL yield identical Today and Topics screens for the same day.

#### Scenario: The learner uses Coach

- **WHEN** the learner restores progress and opts into settings with the same Coach books installed
- **THEN** the selected edition, focus, completion and checklist state match the source profile

### Requirement: DATA-011 Request persistent storage

The app SHALL ask the browser for persistent storage after the first check.

#### Scenario: The first check is not kept

- **WHEN** the first check fails to be written
- **THEN** the app does not request persistent storage until a check is successfully kept

### Requirement: DATA-013 Export data action

The action SHALL be named “Export data”, not “Save”. It SHALL offer saving the file to the device and, where file sharing is available, sending it through the learner's apps. Otherwise it SHALL offer only saving, with a one-line hint that the file can be sent by any means. The app itself SHALL send nothing anywhere.

#### Scenario: The system share dialog is cancelled

- **WHEN** the learner cancels the system share dialog
- **THEN** cancellation is not reported as an error and the file can still be downloaded

### Requirement: DATA-014 Explain when storage is not protected

If persistent storage is not granted, the app SHALL say so once after the request and permanently beside export. In at most three short, nontechnical sentences it SHALL explain that the browser may delete progress when the disk is nearly full and recommend exporting regularly. An export button SHALL be next to the text. Installation advice SHALL wait until the app offers installation.

#### Scenario: Storage persistence is unavailable

- **WHEN** the learner completes the first kept check in a browser that cannot request persistent storage
- **THEN** the app treats storage as not granted and shows the same export guidance
