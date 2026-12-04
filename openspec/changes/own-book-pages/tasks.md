# Tasks

## 1. Render the local exercise PDF

- [x] 1.1 Add PDF.js range reads for the local file and close the document with the panel. Test bounded reads, read failure and disposal (`@req DOC-001`).
- [x] 1.2 Resolve the saved pack's exercise handle, derive the unit pages and wire exercise-number navigation. With an original fixture, verify offline reload after clearing the import selection, ordered page rendering, keyboard page jumping and no PDF network request (`@req DOC-001`).

## 2. Restore access

- [x] 2.1 Add the panel's read-access action and retry the current unit after a grant. Test denial, grant without reload, and checking and keeping progress while access is unavailable (`@req DOC-007`).
- [ ] 2.2 Move the Golitsynsky exercise PDF's access-recovery scope into M2 in the product requirements and leave the broader M3 scope explicit.

## 3. Verify the integrated build

- [ ] 3.1 Run the affected Study browser tests, the demo page regressions and the standard project gates. Measure first-page time on the reference machine and inspect storage for PDF copies.
