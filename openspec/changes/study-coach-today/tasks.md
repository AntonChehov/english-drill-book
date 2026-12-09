# Tasks

## 1. Verify the numeric map

- [x] 1.1 Obtain the per-unit numeric exercise lists for the 16 weaker rows in this repository, without reading the external project. Verify all 115/145 Murphy rows, the 16 warning markers, intentionally empty `[]` rows and IDs in the imported Golitsynsky pack. Do not start mapping implementation until the 16 lists are present.

## 2. Mapping and progress

- [x] 2.1 Integrate the complete map and shared progress projection. Test duplicate and unknown IDs, equal unit numbers across books, shared drills, reviewed empty rows, and 0, 1 and 2+ available-drill cases with unfinished lead work; include the 11 weak rows needing one drill and the five needing two (`@req PROG-017`, `@req PROG-001`).
- [ ] 2.2 Persist Coach selection, focus and the pre-import exemption. Test reload, rejected writes, attempt before vs. after installation across tabs, and manual accept and undo, repeated correction, then pack rebuild without losing or granting credit incorrectly (`@req PROG-013`, `@req PROG-008`, `@req PROG-016`).

## 3. Today and Topics

- [ ] 3.1 Wire the shared Coach state into both views. Verify via keyboard with synthetic packs: switch books and return, valid and stale focus, first unfinished and all passed, exact drill links from both views, a visible unobtrusive warning on all 16 weaker matches, manual credit counting toward completion, optional practice after import, and demo coexistence (`@req PROG-005`, `@req PROG-006`, `@req PROG-008`, `@req PROG-013`, `@req PROG-016`, `@req PROG-017`).
- [ ] 3.2 Reuse the daily checklist. Verify offline reload keeps ticks, a new device-local day starts empty, and demo coexistence shows only one checklist (`@req PROG-009`).
