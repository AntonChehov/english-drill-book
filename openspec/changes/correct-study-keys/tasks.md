# Tasks

## 1. Key corrections and progress

- [x] 1.1 Add validated correction events to the domain and update `contracts/export.schema.json`. Test old export compatibility and the add and replace operations with literal learner text (`@req PLAY-022`).
- [x] 1.2 Regrade affected checks with the corrected key and apply it to new checks and reveals. Test preserved completion, manual verdict and undo, and item isolation (`@req PLAY-022`).
- [x] 1.3 Persist events through the store and keep the exercise and aggregate progress in sync. Test reload, a pack rebuild with stable item IDs, and a correction committed in another tab (`@req PLAY-022`).

## 2. Study controls

- [ ] 2.1 Wire the labelled menu and inline editor to the checked item. Verify both actions by keyboard, failed-save recovery and offline persistence through Study with an original own-book fixture (`@req PLAY-022`).
