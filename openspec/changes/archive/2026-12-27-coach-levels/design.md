# Design

## Context

Coach already derives a row per unit from attempts and drill exemptions. Its topic level is empty. The demo already calculates shares and renders bars, but the percentage is only a CSS width. The current Today spec explicitly excludes a Coach goal.

## Goals / Non-Goals

Use the existing completion model and one source of level arithmetic. Do not change the active program, persist a second progress summary or infer language proficiency from the number of exercises answered.

## Decisions

- Compare the baseline and any alternative on coverage, consistency across editions and representative progress near thresholds. Keep the baseline on a tie. A smoother distribution alone does not establish better teaching. Retain only edition/unit IDs, assigned levels, ordered scale and endpoints; no book titles from units, answers, page images, copied interface assets or raw exports. Use existing typography, spacing and accent tokens; verify every affected control in both themes, including focus, hover, pressed and disabled states where applicable.

- The reference covers all 115 + 145 units. A fifth rung for English unit 120 alone would imply C1 from one unit. The owner chose B2 for that unit. Use edition-keyed arrays indexed by unit number minus one; verify coverage including weak and empty drill rows. No book text (C-01).
- Derive one ladder from both editions' existing lead counts, not topic passes. Denominators are 60, 85, 86 and 29, including missing books. Count each completed nonempty Murphy unit once. Keep topic progression and drill exemptions independent. Apply the existing cumulative 90% and next-level 50% rules without rounding; cap at B1+ until all 260 units are complete. No new reads or writes. Test pure projections and trace IDs (C-08, C-10, C-11).
- Share goal presentation with the demo, retaining its copy, counts and focus order. Identify the shared Murphy goal, give each heading a distinct ID, expose percentages and explain the final threshold. Check keyboard navigation, axe, both themes and pointer highlights (C-07, PROG-018).

## Risks / Trade-offs

- Late storage reads or remote updates → assert settled counts and the selected edition after offline reload, another tab's completion and failed selection. No new writes or migrations (C-04, C-05).
- A missing book could make a percentage look stuck → explain the two-book requirement. This is program progress, not an independent placement test.
