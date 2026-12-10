# Design

## Decisions

- **Reuse Coach progress.** Project each installed Murphy edition through the existing topic-progress calculation, then show its passed and total counts. Reuse the stored Coach selection and its write-before-display failure handling. This avoids a second progress log or a new storage format (C-05, C-08); component tests cover selection, failures and reload.
- **One checklist.** Reuse the existing per-day tick store and the three common block IDs. When Coach is present, render its five blocks instead of a second checklist; without Coach retain the demo blocks. Separate checklists would duplicate the same daily work and risk divergent ticks (C-04, C-05). Component and offline browser tests cover persistence and day changes.
- **Responsive cards.** Keep the demo goal full width and place Today beside the checklist and edition progress on wide screens; stack them on narrow screens. Exercise links and edition buttons expose state in words or signs, not only colour. Native buttons retain keyboard operation; the dropdown is removed (C-07, C-13). Browser tests cover keyboard order, narrow layout and axe in both themes.
- **No new dependencies.** Existing Vue, storage and styles suffice (C-06, C-12); CI measures bundle size and audits dependencies. Synthetic packs and project-authored text keep published book content out of the repository (C-01); screenshots and tests are reviewed.
