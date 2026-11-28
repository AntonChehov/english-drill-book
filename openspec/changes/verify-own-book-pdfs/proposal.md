# Proposal

## Why

The own-book form checks file names. It needs to confirm that each PDF matches the selected edition and document role before it saves a selection.

## What Changes

- Compare each selected file's SHA-256 with the value in the edition profile before writing the selection. For Golitsynsky, check the exercise PDF and key PDF against their respective hashes.
- Show a Russian message identifying the mismatching file or the file that could not be read and let the learner choose it again. Preserve the previous saved selection, added books and progress if any check fails.
- Read and hash each PDF locally. Persist the same references as before. Production profiles need the four SHA-256 values provided or confirmed by the owner. Automated tests use original fixtures.
- Size is small. One requirement changes and the storage format stays the same.

## Requirements

PACK-006. Pack extraction, Study pages and key review follow separately. When extraction is added, verify the exact bytes it consumes.

## Capabilities

None.
