# Proposal

## Why

An approved README update cannot pass the required PR evidence gate without a product OpenSpec change, review record and archive commit. Pure explanatory documentation should not need those artifacts, but process and product rules must not acquire a blanket bypass.

## What Changes

- Permit PRs changing only `README.md` and `docs/how-it-works.md` to omit the OpenSpec change, review record and archive commit. Keep a PR description with Problem, Solution, Requirements (`None`) and Self-review; forbid a `Change:` line and reject a stale head SHA. No screenshots or metrics are needed because these files are not read by the app or tests. Once static checks pass and the owner's text remarks are answered, mark the draft ready to trigger the evidence check.
- Explicitly exclude `docs/constitution.md`, `docs/process.md`, `docs/product/`, `docs/decisions/`, `openspec/`, scripts, CI configuration and all other paths from the exemption. Renames count by both old and new paths; empty or incomplete file lists do not qualify.
- Update C-14/C-18 and `docs/process.md` to document this narrow exception. Add focused tests for eligible and ineligible PRs and for normal checks remaining effective.
- Deliver this policy change as a separate, fully reviewed and archived OpenSpec PR. After it merges, publish the already committed README branch as a documentation-only PR.

## Requirements

No product requirement IDs: this changes the PR policy, not learner behaviour. No app functionality is deferred.

## Capabilities

None.
