# Tasks

## 1. Defer extracted-key review

- [x] 1.1 In `docs/product/02-content-packs.md`, mark PACK-008 `[later]` without changing its behavior or ID. In `docs/roadmap.md`, remove the queue from M2 slice 1 and list PACK-008 under Later, unscheduled, with the condition for revisiting it. Verify that text exercises and progress transfer remain in M2, and manual key correction stays in scope.
- [x] 1.2 Run `pnpm spec` and `pnpm trace`. Verify the change affects only planning and product documentation; the DATA-007 export requirement and living specs stay unchanged.
