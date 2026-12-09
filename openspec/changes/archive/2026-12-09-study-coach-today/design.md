# Design

## Context

Today and Topics share demo progress, but the demo program contract requires a scale and goal. Study already accepts an exact exercise target; Golitsynsky exercise IDs are not its unit IDs.

## Goals / Non-Goals

Derive Coach progress from the same attempts as Study. Do not invent CEFR metadata, add a second program instance, or extend the demo-only two-step Study resolver to arbitrary own-book links.

## Decisions

- **Numeric, edition-specific joins.** Key the ID-only map by Murphy pack and unit ID, not by title or unit number alone. Include all 260 units: keep the 16 weaker links as numeric exercise arrays with a separate edition/unit warning marker; `[]` means a reviewed row with no suitable drills, while a missing row is an error. Resolve listed Golitsynsky IDs to their actual units in the installed pack and reuse the existing Study URL. Keep exercise completion keyed by pack and exercise, so a completed drill can count for either mapped topic without sharing lead progress.
- **One projection for both screens.** Filter mapped IDs against installed content before calculating counts. Reuse the focus-or-first rule and daily tick storage. Keep the selection and per-edition focus distinct from demo settings; if the choice no longer exists, use the first installed Murphy edition in catalogue order.
- **Record the availability transition, not a second progress log.** In the same transaction that first installs Golitsynsky, record the already complete mapped Murphy units for both installed editions. Use the same effective done state as Study, including manually credited exercises, corrections and cache rebuilds. A later pack rebuild must not take a new snapshot. A render-time flag or timestamp comparison cannot reliably distinguish a pre-import pass from an attempt committed after import in another tab.

## Risks / Trade-offs

- **A valid ID can point to the wrong drill.** The source's thematic review was semi-automatic, not independent confirmation of each match. Keep all 16 weaker links usable but show a visible, unobtrusive note that the topic may not match the proposed exercises; the learner can credit an exercise without solving it. CI checks both complete Murphy unit inventories, warning markers for the 16 weaker rows, uniqueness within rows and referenced Golitsynsky IDs (C-01, C-11). Do not mistake a weak match for a reviewed empty row.
- **A saved exception can mask changed answers.** Re-evaluate lead completion from attempts; the exception only waives drills. Test correction and undo, rebuild, and the import/attempt boundary (C-05). Keep derivation pure and exercise it in unit tests (C-08, C-10).
- **Two screens and a new selector can regress offline or keyboard use.** Cover the linked flow offline with synthetic packs and use existing browser, accessibility and bundle gates (C-04, C-06, C-07).

## Migration Plan

Use optional local settings records without rewriting attempts or bumping IndexedDB. Do not infer historical exemptions for profiles that already have Golitsynsky at rollout. Rollback leaves existing progress readable; the future export/import work must carry the exemption metadata to reproduce Today and Topics.
