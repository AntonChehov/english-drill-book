# Proposal

## Why

Coach shows the learner how much of a book is done but not how close they are to their goal. The demo already has a ladder. The first M3 slice brings it to the real Murphy program, with a readable percentage at each level. Large change: it spans program data, progress rules and Today.

## What Changes

- Show one full-width «Цель» A2 → B2 across both Murphy editions. Each A1–B2 rung shows the percentage and counts of fully completed Murphy units, independent of drills and book selection. Absent units count as unfinished. B2 requires all 260 units. The demo remains separate.
- Use only the owner's level assignments by unit number. Count English unit 120 at B2 rather than introducing C1 for one unit.
- Keep existing topic completion, focus, checklist, selection and drill exemptions. No level badges on today's topic, placement test, goal editor, catalogue or spaced repetition in this slice.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `program`: extend PROG-017 with unit levels and PROG-002/003 with Coach shares and completion. Preserve PROG-004.
- `today`: update PROG-006 and PROG-013 for Coach goals; retain PROG-018 pointer feedback.

## Impact

Built-in level assignments, Coach projection, Today components, product reference and tests. No dependency, storage, export or network changes.
