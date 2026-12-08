# Proposal

## Why

The app can verify and keep the two fourth-edition Murphy PDFs. Their units, exercises and keys still need to become local content packs before the learner can study from them.

## What Changes

- Import a saved, verified Essential Grammar in Use or English Grammar in Use PDF. Each edition uses one PDF for the exercises and keys.
- Build and validate the pack on the device. Add the book and its file reference to the library together. A failed import leaves existing books, selections and progress intact.
- Open imported units in Study, render pages from the readable saved PDF and check answers offline.

## Requirements

PACK-001, PACK-005, PACK-006 and DOC-001. PACK-008 answer review and progress export are separate slices. Extending DOC-007 access recovery to Murphy remains in M3.

## Capabilities

### Modified Capabilities

- `content-packs` supports local Murphy pack construction.
- `pages` renders pages from readable imported Murphy PDFs.

## Impact

The edition readers, own-book form, library import and Study page source. The installed PDF.js and existing pack and storage formats are sufficient.
