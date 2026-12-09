# Study Coach on Today

## Why

Today lists imported workbooks but leaves learners to pick a unit and find related practice themselves. Patch 1.0.2 gives learners a next step using the books they already added.

## What Changes

- Add a Coach recommendation for one selected Murphy edition, with book-specific progress, linked Golitsynsky practice and the daily checklist. Include the 16 weaker thematic matches with a visible, unobtrusive note that the topic may not match the proposed exercises.
- Keep the demo program as it is. Goals, level calculation and the rest of the M3 program are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `program`: partial PROG-017 (Murphy–Golitsynsky pairing) and the PROG-016 exception to PROG-001.
- `today`: PROG-006 and PROG-013; reuse PROG-005 and PROG-009.
- `topics`: PROG-008 for imported Murphy editions.

## Impact

Large (`spec-driven`): progress and local persistence, Today and Topics, and links into existing Study routes. No changes to the program contract or runtime dependencies.
