# Proposal

## Why

Today has a placeholder for own books. The library needs a way to remember the learner's chosen edition and PDF files before the on-device reader can build a study pack.

## What Changes

- Open an inline «Добавить свою книгу» form on Today. Offer *Essential Grammar in Use* (4th), *English Grammar in Use* (4th), and Golitsynsky (9th). The first two need one PDF each. Golitsynsky needs one for the exercises and one for the keys.
- Let the learner save the complete file selection, reopen it after a reload, replace it, or clear it. Explain that exercises will become available when book reading is added. A saved selection leaves the library and existing progress as they were.
- Save read-only references to the original files in IndexedDB. The proposed first release supports desktop Chrome and Edge. In browsers without the file picker Today explains the limitation, and the demo behaves as before.
- Move IndexedDB to version 3, preserving data from versions 1 and 2.

Size: large because the storage schema changes. This delivers the Today action in PROD-002 and the edition and PDF selection part of PACK-005. DATA-001 and DATA-005 apply to the new storage. Hash verification (PACK-006), pack extraction and Study pages (the rest of PACK-005), review of keys (PACK-008) and key corrections (PLAY-022) follow in later changes.

## Capabilities

### Modified Capabilities

- `app-shell` — the own-book action on Today, beside the demo offer or the existing library.
- `content-packs` — choosing an edition and keeping its PDF references on the device.

## Impact

Today, the book edition list, local file access, IndexedDB and their tests. No new runtime dependency.
