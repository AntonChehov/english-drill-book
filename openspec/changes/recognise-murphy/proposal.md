# Proposal

## Why

An extra cover changes a PDF's hash and page numbers, not the exercises. Today both selection and import reject that copy before reading it. Simply accepting any PDF would risk pairing answers with the wrong exercises.

## What Changes

- Large M3 slice: recognise complete, layout-compatible fourth editions of Essential Grammar in Use and English Grammar in Use even when pages shift. Locate units, exercise pages and keys from the document, then open their actual pages in Study.
- Amend PACK-006 in `docs/product/02-content-packs.md` only for these two profiles: an exact match remains sufficient for selection; otherwise require complete structural recognition. Validate again at import. Keep exact matching for both Golitsynsky documents.
- Refuse ambiguous, incomplete, wrong-edition and image-only copies without overwriting a previous choice or progress. Explain the reason in Russian.
- This is the Murphy part of BOOK-004, not all of BOOK-003. The 90% thresholds, confirmation report, incomplete keys, Golitsynsky recognition, OCR, new editions and background progress are outside this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `content-packs`: BOOK-004 for both Murphy profiles and the PACK-006 exception. Preserve PACK-005 import guarantees.

## Impact

Local file verification, PDF text extraction, Murphy profiles and reader, import feedback and tests. Keep the current pack format, file references and progress IDs. No book text, uploads or new dependencies.
