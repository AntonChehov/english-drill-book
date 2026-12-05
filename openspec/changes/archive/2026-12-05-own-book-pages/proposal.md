# Proposal

## Why

After importing Golitsynsky, learners can do its exercises in Study. Study should also show the corresponding pages from their local PDF and let them restore access when the browser asks again.

## What Changes

- **DOC-001** — Show the current unit's pages from the saved Golitsynsky 9th-edition exercise PDF, including offline. Activating an exercise number scrolls to its starting page.
- **DOC-007** — Bring file-access recovery forward from M3 for this PDF. The panel offers one button to renew read access. Exercises, checking and progress stay usable while the PDF is unavailable.
- The review queue, pages from the key PDF and support for other editions remain future work.

## Capabilities

### Modified Capabilities

- `pages` — Local exercise pages and file-access recovery in Study.

## Impact

Large change. Study gains a local PDF source, range reads and a permission state. Existing imported packs and their saved file handles work without a storage migration. Tests cover local rendering, recovery and offline use.
