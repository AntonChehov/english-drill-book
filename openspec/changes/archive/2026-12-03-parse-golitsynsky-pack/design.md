# Design

## Context

The saved selection is one form draft. The library uses validated packs. PDF.js already returns numbered pages of text and coordinates for the demo.

## Decisions

- **Keep the two operations distinct.** Selecting and saving files retains the existing draft flow. A separate import action reads the saved Golitsynsky pair and reports the result in place. Added file references belong to the pack ID so clearing the draft or choosing another edition cannot break the added book.
- **Verify the bytes handed to PDF.js.** Read and hash one role at a time, passing that same byte buffer to the existing PDF.js worker after a match. Checking only the saved handle could admit a file changed since selection. Load the reader on demand using app-owned assets (C-02, C-04, C-06). No runtime dependency is added (C-12).
- **Interpret printed structure in the domain.** Use an edition-specific profile of page ranges and structural rules. Build exercise and answer records separately, pair by printed IDs, and preserve exercise page ranges and source roles. Refuse unexplained missing, duplicate or ambiguous matches. Record actual open exercises as such; a failed key read is not an open exercise. Use the existing validation and report its JSON path and rule (C-08, C-11).
- **Commit pack and references together.** Wait for validation before a single IndexedDB transaction. Publish the library update only after commit. Key the references by the added pack's ID, independently of the form draft. A retry of the same edition keeps stable exercise IDs and leaves progress alone. Test reopening an existing database and rollback on write failure (C-05).
- **Verify without redistributing books.** Use original synthetic exercise and key PDFs for repository tests, including page breaks and conflicting IDs. Report only counts and failure categories when calibrating against the supported files locally. Test that an import uses only the app origin and stays within the 5 MB storage budget (C-01, C-02, C-03).
