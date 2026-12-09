# Tasks

## 1. Coach Today layout

- [ ] 1.1 Restyle the Coach Today card as the demo card: the source line, the title, steps 1 and 2 with chips and counts, «Открыть юнит», «можно больше», the weak note, the status badge, plus the pre-import and complete states. Component tests cover the states, chip names that do not rely on colour, and keyboard order (`@req PROG-006`).
- [ ] 1.2 Add «Прогресс по учебникам»: per-edition counts and bars, selection by click or keyboard, a selected marker, the failed-write alert, and persistence across reload. Remove the drop-down. Test with one and two editions (`@req PROG-013`).
- [ ] 1.3 Give Coach five checklist blocks with hints and keep the demo's three. Test per-day ticks and the case where both demo and Coach are shown (`@req PROG-009`).

## 2. Page and docs

- [ ] 2.1 Use two columns on wide screens and one column on narrow ones. Update the browser test and screenshots with synthetic packs. Check axe and the narrow viewport.
- [ ] 2.2 Update `docs/product/08-interface-reference.md`. Run the static checks, unit and browser tests, and strict OpenSpec validation.
