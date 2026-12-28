# Design

## Context

Library currently separates the add form from stored book cards. The form restores a single saved edition and excludes both readable and unreadable packs. Today links directly to the form.

## Goals / Non-Goals

Make discovery independent of opening the form. Keep one selection flow and one source of library state. No file probes on page load, new persisted state or reader changes.

## Decisions

- Join built-in edition metadata to the ready library by stable ID. Reuse stored cards for installed entries, including progress and levels. Render missing entries separately, never a second copy of an installed book. Keep loading and storage errors distinct from an empty library. Do not import PDF readers to obtain display metadata.
- Derive attention from an unreadable pack. A saved choice alone is not an installation. Do not infer file access from pack readability: moved files and permissions belong to BOOK-007/009.
- Use one existing form, not a form per row. Explicit selection outranks restoration; restore handles only for the same edition. With no explicit target, retain Today's restore/default behaviour. Keep the selector restricted to missing editions, invalidate stale picker results on changes and return focus to the invoking action or a surviving heading.
- Use the existing picker capability check, not user-agent detection. Reuse the demo pair's shared action and eligibility. No automatic download when browsing. Keep previously added demo books visible alongside own books.

## Risks / Trade-offs

- Stale library updates or a late picker could apply files to the wrong edition. Exercise selection changes, cancellation and cross-tab updates in component tests; check unchanged progress after reload (C-05).
- Use original fixtures, check browser requests and offline own-book access (C-01–04). Check lazy loading and bundle budgets in CI (C-06). Inspect phone and desktop, both themes, keyboard focus and axe; exercise Chromium import and Firefox/WebKit demo fallback (C-07, C-13).
- Keep metadata pure and browser access in existing storage/UI layers. Lint, type checks, coverage and requirement tags measure C-08–11. No new dependency (C-12) or migration.
