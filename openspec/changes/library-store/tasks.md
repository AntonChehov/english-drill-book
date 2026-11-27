## 1. Dependency

- [x] 1.1 Pin `pinia` 4.1.x exactly; install it in `main.ts`; add a test helper that gives each test a fresh Pinia
- [x] 1.2 Write ADR 0006 with `pnpm size` before and after and `pnpm audit`; stop and ask the owner if growth exceeds about 3 kB gzip (design C-06)

## 2. Library store

- [x] 2.1 Add `useLibrary` (design D1–D3); `App.vue` loads it once and follows other tabs; verify with unit tests named `@req PROD-011`, `@req PACK-004`

## 3. Views on the store

- [x] 3.1 `DemoBooks`, `TopicsView`, the demo program and Study read the store; `useUnit` calls `addDemo` (D8); delete `state.ts` and `check.ts`; existing tests stay green

## 4. Removing packs

- [x] 4.1 Add `Store.removePacks(ids)` and skip a draft of a removed pack (D4); verify with storage tests named `@req PACK-007`

## 5. «Убрать демо»

- [x] 5.1 Add the inline confirmation and `removeDemo` (D5); Today without a program (D7); verify with component tests named `@req PACK-007`, `@req PROG-013`, axe in both themes

## 6. Offers

- [x] 6.1 Two cards on a clean start; no demo offer once an own book is stored; Topics wording (D6–D8); verify with tests named `@req PROD-002`, `@req PROG-008`

## 7. End to end

- [x] 7.1 Remove the demo by keyboard, reload, a second tab on focus; verify with end-to-end tests named `@req PACK-007`
- [x] 7.2 Update the screenshots and the Today section of `docs/product/08-interface-reference.md`
