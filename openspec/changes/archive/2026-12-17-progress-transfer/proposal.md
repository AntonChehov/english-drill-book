# Proposal

## Why

Progress survives app updates but cannot yet be backed up or moved to another browser. Finish M2 by giving learners an offline way to keep a copy and restore it without overwriting existing attempts.

## What Changes

- Export one JSON file from «О приложении»: attempts, learner key corrections, daily checklist ticks and settings; no books, packs, file references or drafts. Offer download and, if supported, the device's file-sharing dialog (DATA-007, DATA-013).
- Validate before importing. Merge by attempt ID and unite checklist ticks; apply settings only by explicit choice. With the same books and imported settings, Today and Topics match the source (DATA-008, DATA-009).
- Ask for persistent storage after the first successful check. If not granted, show a one-time warning and keep it next to export (DATA-011, DATA-014).
- Extend the existing version 1 contract with optional Coach settings already stored by the app. Existing version 1 files remain valid.

## Capabilities

### Modified Capabilities

- `progress-data`: backup, restore and persistent-storage guidance.

## Out of Scope

Book transfer, clearing all data, installation prompts, cloud sync and the extracted-key review queue.
