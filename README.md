# English Drill Book

> An offline-first trainer for Russian speakers learning English with their own grammar workbooks — and a practical demonstration of **specification-driven development (SDD) with an agentic software factory**.

**Try the [live demo](https://antonchehov.github.io/english-drill-book/)** with two original books; no account or PDF needed. Version 1.0 supports the learner's own books, and patch 1.0.1 is merged. The demo is deployed from `main` after each merge. See the [`roadmap`](docs/roadmap.md).

![Today in the demo: the goal, the level ladder and today's topic with its two steps](docs/images/today.png)

## A small product, a production-grade process

English Drill Book is a deliberately small educational application used to demonstrate delivery practices normally applied to larger corporate projects. Much of this repository is therefore infrastructure, tests and process: specifications and approval gates, separate implementation and review, black-box validation, and CI checks that require evidence before a change can merge. The application makes those practices concrete and their cost and effect measurable.

The public repository includes:

| What                                                    | Value                                                                                                          |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Delivered OpenSpec changes                              | 36; proposal, tasks and review for each, with design and delta specs where needed                              |
| Releases                                                | v0.1.0, v0.2.0, v1.0.0 (automated with release-please)                                                         |
| Application code (`src/`, TypeScript and Vue)           | about 24,000 lines                                                                                             |
| End-to-end tests (`e2e/`) / tooling (`scripts/`)        | about 5,700 / 6,700 lines                                                                                      |
| Unit tests                                              | 1,134 in 95 files; `src/domain` covered at 95 % lines and branches or more                                     |
| End-to-end tests                                        | 146, on Chromium, Firefox and WebKit, in 11 CI shards                                                          |
| Requirements with IDs                                   | 113 in [`docs/product/`](docs/product/), 75 in the living spec, each named by a test (checked by `pnpm check`) |
| Constraints of the [constitution](docs/constitution.md) | 19, each with a measurement enforced in CI                                                                     |
| Pull request pipeline                                   | build, types, lint, unit, 3-browser e2e, Lighthouse, screenshots, evidence check, within 4 minutes             |

## The app

Grammar workbooks are good material and poor software: a PDF cannot check an answer, remember a mistake or tell you what to do today. English Drill Book is the layer on top:

- **A foundation for many books** — the core separates study, checking and progress from per-edition PDF readers, so more books and editions can be added without replacing the learning flow. It starts with _Essential Grammar in Use_ and _English Grammar in Use_ (Murphy, 4th editions) and Golitsynsky (9th). The learner supplies their own PDFs; edition-specific profiles read exercises and keys **on the device**, without storing book text in this repository. [Try two original demo books](https://antonchehov.github.io/english-drill-book/) first.
- **Exercise player** — type an answer, get it checked with tolerance for contractions, optional words and typos; correct a key locally when the book is wrong.
- **Program** — an ordered path of topics with CEFR levels, each tied to a unit of a grammar course and to matching exercises in other books; Today picks the topic, Topics shows the path.
- **Local-first** — no account, no server, no tracking. A PWA that works offline; progress lives in the browser and can be exported and imported.

## The factory

```mermaid
flowchart LR
  O["Owner: spec, architecture, core of each slice, acceptance"]
  C["Coordinator agent"]
  I["Implementer"]
  R["Reviewer: fresh context, review rounds"]
  V["Validator: no source code, holdout scenarios"]
  M["Mechanic: push, CI watch, archive"]
  O -- "approves proposal, tasks, specs" --> C
  C --> I
  I -- "same commit" --> R
  I -- "same build" --> V
  R -- "review.md" --> I
  V -- "observations only" --> I
  C --> M
  M -- "green CI, archive commit" --> O
  O -- "approves and merges" --> D["main, demo deployed"]
```

1. **Specification first.** Product changes are [OpenSpec](https://github.com/Fission-AI/OpenSpec) changes: proposal and tasks, with design and delta specs where needed. The owner approves them before implementation. Requirement IDs flow from [`docs/product/`](docs/product/) into specs and test names.
2. **Roles with fixed views of the repository.** The implementer never sees the acceptance scenarios. The reviewer starts with a fresh context and only writes its round of `review.md`. The validator drives the production build in a browser against holdout scenarios kept in a private repository, and never sees the code; the implementer gets only what was observed. Why: an agent that reads the scenarios satisfies their letter, an agent that reads the code fixes instead of reporting, and an author reviewing their own change sees what they meant to write. Details: [`docs/process.md`](docs/process.md).
3. **Evidence, not trust.** CI checks the pull request description, a review record whose hash must match the diff it approved, CI-made screenshots and numbers, and an archive commit that may only move files (constitution C-18).
4. **Bot identity.** Child agents commit and open pull requests as a GitHub App; branch protection requires the owner's approval. A human approves every proposal and every merge: Level 4 of Shapiro's taxonomy, not a "dark factory".

### Across vendors

The process is described in public documents and enforced by CI; private role profiles and harness settings are not published. In practice work has continued across **Claude Code, OpenAI Codex and Gemini-based Antigravity**, including the handoff on PR #55. The process does not depend on one agent CLI.

### A project-specific workflow

Like [Oh My Pi](https://github.com/can1357/oh-my-pi), this workflow evolved through incidents and measurement rather than a fixed template. It differs from Oh My Claude Code and Oh My Codex in ways that matter here:

- **Cross-vendor work.** The same process can continue in another agent CLI without changing the public acceptance gates.
- **CI-enforced evidence.** Traceability, review hashes, archive rules and performance budgets are checked by the pipeline, not left to prompts.
- **Separate views.** The validator tests a build without source access; the reviewer examines the implementation independently. Their private configuration stays private.
- **Measured changes.** A retrospective can adjust a specific step and compare outcomes without adding a general-purpose orchestration layer.

## How it evolved

- **MVP first.** Milestone 1 was a public demo: two original demo books, Study, the answer checker, progress kept offline. Version 0.1.0 shipped five days after the first commit; the program, Topics and the two-step lesson followed in 0.2.0.
- **Spikes before commitments.** Before own books, research spikes compared a generic heuristic PDF parser, OCR and LLM extraction against copyright constraints, offline operation and cost. They chose on-device parsing with per-edition profiles that hold no book text, plus local key correction; every supported edition was then measured against its unit and exercise inventory before the parsers were written.
- **Retrospectives with numbers.** After 16 changes a retrospective analysed agent sessions and revised the process ([`workflow-retro`](openspec/changes/archive/2026-11-24-workflow-retro/)): archiving in the change's own pull request, lighter review records, validation in parallel with review, and shorter artifacts. Across the next three product changes ([report](docs/process/optimization-round-1.md)), the coordinator's average context fell 47 %, its peak 66 %, and relative token cost per call 68 %; planning and review words per added line of code fell from 4–7 to 1–2. Review still caught real defects, including one critical finding. In the owner's experience, these targeted process changes worked better here than an always-on agent advisor such as Oh My Pi's; the linked report measures before and after the changes, not an advisor head-to-head. A second retrospective set the 4-minute pipeline budget and moved archiving after green CI.

## Content and copyright

This repository contains **only original content** written for the demo, and no text from any published textbook. The app is a companion for books a learner already owns: their PDFs are read on their device, the extracted answers are kept there and sent nowhere (see [`docs/product/02-content-packs.md`](docs/product/02-content-packs.md)).

## Stack

Vue 3, TypeScript, Pinia, Vite, pdf.js, Vitest, Playwright, oxlint; deployed as a static PWA on GitHub Pages; Conventional Commits and release-please. Reasons are recorded in [`docs/decisions/`](docs/decisions/). A one-page summary of the process is [`docs/how-it-works.md`](docs/how-it-works.md).

## Commands

Node 22 (see `.nvmrc`) and pnpm through Corepack:

```sh
corepack enable
pnpm install
pnpm exec playwright install chromium firefox webkit
```

| Command                       | What it does                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                    | development server with hot reload                                                                                |
| `pnpm build`                  | production build into `dist/`                                                                                     |
| `pnpm preview`                | serves the production build at <http://localhost:4173/>                                                           |
| `pnpm check`                  | types, lint, formatting, OpenSpec validation, requirement traceability, dependency advisories                     |
| `pnpm test`                   | unit tests                                                                                                        |
| `pnpm test:coverage`          | unit tests with the coverage thresholds of `src/domain`, without the speed test                                   |
| `pnpm test:speed`             | the speed test of the checker (CHK-014), without coverage instrumentation                                         |
| `pnpm e2e`                    | builds, then runs the end-to-end tests on Chromium, Firefox and WebKit; `PREVIEW_PORT` moves the preview off 4173 |
| `pnpm size`                   | initial JavaScript and CSS of the last build against the budgets; writes `metrics.json`                           |
| `pnpm lhci`                   | Lighthouse on the last build, mobile profile                                                                      |
| `pnpm screenshots`            | screenshots of the last build: every view, both themes, two widths, into `screenshots/`                           |
| `pnpm verify`                 | `check`, `test:coverage`, `test:speed`, `e2e`, `size` and `lhci` in turn: the gates CI runs, locally              |
| `pnpm format`                 | formats the code with Prettier                                                                                    |
| `pnpm commitlint --from main` | checks the messages of the branch's commits                                                                       |
| `pnpm review:hash <change>`   | the hash of the diff a review reads, for its line `Reviewed:`; fetches `main` first                               |
| `pnpm review:check <change>`  | checks a review record's form and hash before a push                                                              |

On every pull request CI runs the same gates, publishes screenshots and numbers in a comment and checks the evidence the constitution asks for (C-18); see `.github/workflows/`.

## Licence

Code: [MIT](LICENSE). The demo books and other original content: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
