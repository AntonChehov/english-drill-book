# 0006 — Pinia holds the library state

Date: 2026-11-26. Status: accepted.

## Context

Which books are stored, whether they are being read and what failed lives in module refs of `src/ui/demo/` (`demoState`, `partialDemo`). The start screen, Topics and Study each load it on their own, and adding the demo is written in two places. Own books (milestone 2, slice 1) add a second kind of book to the same state, and removing the demo adds a write that every screen must see. ADR 0004 left the choice between Pinia and composables to the implementation, with a decision record; constitution C-12 asks a new runtime dependency to state what it replaces and its size.

## Decision

`pinia` 4.1.0, pinned to that exact version, with one setup store, `useLibrary`, in `src/ui/library/` (change `library-store`).

- It replaces the module refs of `src/ui/demo/state.ts` and the loading of `check.ts`: the store is loaded once by `App.vue` and again when another tab writes, and every screen reads it.
- Only `src/ui` uses it (C-08); the domain and the storage do not know it.
- A setup store, not an options store: it is written as the composables of the app are, with `ref`, `computed` and functions.
- Its runtime dependency is `nostics`. Its peer `@vue/devtools-api` 8 is a development dependency: Pinia calls it only in a development build, so the production build has none of it. It brings `@vue/devtools-kit`, `@vue/devtools-shared`, `birpc`, `hookable` and `perfect-debounce` into the development install. All seven packages are under the MIT licence.
- The original `pnpm audit` passed. On 2026-12-01 it reported `cross-spawn` (critical, via OpenSpec) and `glob` (moderate, via Lighthouse). Both versions were already locked before Pinia was added.
- `third-party-notices.txt` lists the runtime dependencies of `package.json`, so Pinia's notice ships with the app without a change to the build.

## Size

Measured on production builds with `pnpm size` (gzip, level 9), initial JavaScript against the budget of 120 kB:

| Build | Initial JS |
| --- | ---: |
| Before this change | 50.31 kB |
| Pinia installed, no store | 51.61 kB |
| Pinia with a setup store of a few lines | 53.37 kB |
| Library implementation | 58.87 kB |

Pinia costs about 3 kB gzip in the first screen once a store is defined; the library implementation's code comes on top. Nothing loaded later changes.

## Alternatives

- **More module refs**, as now: every screen keeps its own loading and its own copy of adding, and removal would have to reset each of them.
- **A store written for this app** with `provide` and `inject` or a module-level `reactive`: no dependency and under 1 kB, but it re-creates what Pinia does (one instance per app, a fresh one per test, actions that are plain functions) without its tests, and without the devtools view of the state during development.
- **Pinia 2**: it depends on `vue-demi`, which runs an install script and is kept for Vue 2 compatibility only.

## Consequences

- Each app instance needs a Pinia: `main.ts` installs it, and every test that mounts a screen gives it a Pinia of its own, so no state passes from one test to the next.
- A Pinia upgrade is reviewed like any pinned runtime dependency: its size is measured again and recorded here.
