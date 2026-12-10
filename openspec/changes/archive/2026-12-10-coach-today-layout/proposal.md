# Proposal

## Why

Coach shipped in 1.1.0 as an unstyled list with a drop-down. The planned layout follows the owner's earlier Study Coach app, without the goal card (deferred).

## What Changes

- Wide screens get two columns: the Today card on the left; «Другие дела дня» and «Прогресс по учебникам» on the right. Narrow screens get one column. The demo keeps its goal card above, full width.
- The Coach Today card follows the demo card: the heading «Сегодня» with «другая тема», then «<book> · юнит N» and the topic title, without a level tag. Below come two steps with exercise chips:
  - «1. Мёрфи: правило и упражнения · done / total», with the main action «Открыть юнит» at the first unfinished required exercise.
  - «2. Голицынский: закрепление · done / needed для зачёта», with «можно больше: подобрано N» when more drills are listed than needed.
  - the weaker-match note, then «Статус темы:» with a state badge.
- «Прогресс по учебникам» lists each installed Murphy edition with «passed / total тем» and a bar. Choosing an edition makes it the Coach book and is remembered. The selected edition is marked by a sign and by its accessible name. This card replaces the drop-down.
- «Другие дела дня» for Coach has five blocks, each with a short hint: Слова, Слушание, Чтение, Говорение, Письмо. Ticks keep the per-day storage. The demo alone keeps its three blocks. When Coach is shown, its five blocks are used.
- No exercise-type labels: packs lack them.
- `docs/product/08-interface-reference.md` describes the new Today layout.

Size: large. The implemented diff exceeds the small-change line threshold; there is no storage format change.

## Requirements

PROG-006 (what Today shows), PROG-009 (daily checklist), PROG-013 (the Coach book selection). Deferred: goal, level ladder and level tags for Coach.

## Capabilities

Modified: `today` (PROG-006, PROG-009, PROG-013).
