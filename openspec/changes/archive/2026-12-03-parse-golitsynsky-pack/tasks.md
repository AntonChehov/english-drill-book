# Tasks

## 1. Read and validate the pack

- [x] 1.1 Build a Golitsynsky profile and pair exercises and keys by printed IDs. Test synthetic PDFs with page breaks, open exercises, duplicates, missing matches and misleading numbering (PACK-005).
- [x] 1.2 Verify, then extract the same PDF bytes for each role. Validate the assembled pack and surface validation paths and rules. Test changed files, swapped roles, unreadable text and invalid packs (PACK-001, PACK-005, PACK-006).

## 2. Add to the library

- [x] 2.1 Store validated pack and pack-owned file references atomically. Test rollback, reload, a pre-change database, retries, and clearing or replacing the draft without affecting the added book and progress (PACK-005).
- [x] 2.2 Wire the accessible import action and Russian result messages. Test with original PDF fixtures, including reload while offline after import, network isolation, and storage growth below 5 MB. Verify the supported exercise/key files locally and share only structural counts and failure categories (PACK-005, PACK-006).
