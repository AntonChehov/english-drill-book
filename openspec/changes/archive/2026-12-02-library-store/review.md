## Round 1

Reviewed: 6d2fe6c2b7f4
Verdict: changes requested

### F1 Late Study writes restore deleted demo data

Severity: critical

In `src/storage/db/store.ts:306`, `appendAttempt` writes without checking the pack. In `src/ui/study/preferences.ts:92`, a queued zoom change writes the whole cached zoom map after 300 ms or on disposal. In Chromium, queue a zoom in a demo unit, remove the demo in another tab, then check an answer before the Study tab receives the update. With the broadcast delayed until focus, the pack and draft stores stayed empty, but the attempt, derived record and `pageZoom` returned. The focus-topic action in `src/ui/demo/program.ts:28` also writes without checking that its program is still installed. Check the pack or program within the same transaction as each write so removal stays final (PACK-007).

### F2 Today and Study offer the demo with an own book stored

Severity: critical

`src/ui/library/library.ts:59` treats the initial empty arrays as an empty library. In Chromium with an own book stored and the validation chunk delayed, Today showed «Попробовать демо» and a click added the demo after validation resumed. A demo address opened before an own book appeared also kept «Добавить демо-книги и открыть раздел» after a focus refresh because the watcher at `src/ui/study/unit.ts:129` only handles open units. Base the offer on a successful current library read and enforce eligibility when adding (PROD-002).

### F3 An in-flight automatic repair reinstalls the removed demo

Severity: critical

At `src/ui/library/library.ts:139`, the startup read launches a repair that writes unconditionally through `add` at line 94. In Chromium, start repairing a partial demo in tab A with its PDF request held. In tab B, let the repair fail and confirm removal. IndexedDB then has no packs. Release A's request and both packs return without a user action. Make the repair write conditional on the stale demo it read still being stored in the same transaction (PACK-007).

### F4 Stored outdated demo can lose the removal action

Severity: critical

`src/domain/books/demo/kept.ts:47` omits valid packs with an outdated version from both result lists. `src/ui/components/DemoBooks.vue:66` and `:102` use those lists to decide whether to show the section and removal action. With both demo packs at an older valid version, an own book present and the PDFs unavailable, Chromium showed only the own book. Both demo packs remained in storage with no way to remove them. Track the presence of stored demo packs independently from readability (PACK-007).

### F5 Escape leaves the confirmation open after Tab moves focus out

Severity: critical

`src/ui/components/DemoBooks.vue:104` listens for Escape only on the confirmation container. With the demo and an own book stored, open the question, Tab from «Отмена» to the own book's first unit, and press Escape. Chromium leaves the question open and does not return focus to «Убрать демо». Handle Escape while the confirmation is open (PACK-007).

### F6 A library read failure is silent on Today and Topics

Severity: critical

`src/ui/library/library.ts:150` records the read failure, but `src/ui/views/StartView.vue:29` and `src/ui/views/TopicsView.vue:56` render empty-library content without a failure message. With an own pack stored, a failed `getPacks` call on startup makes Today look like a clean profile. `src/ui/views/Today.test.ts:159` even expects no alert. Show the read failure in the library area and allow a retry while keeping the surrounding view usable (PROD-011).

### F7 About test fails when library startup outlives the previous test

Severity: critical

`src/ui/App.vue:38` now starts opening storage on About. `clearSiteData` in `src/ui/testing/study.fixture.ts:64` can see the fake open request report `done` during `upgradeneeded`, close it before `success`, and abort the migration. The next theme test receives `StorageError: Storage unavailable` caused by `AbortError`. Reproduced with `pnpm exec vitest run src/ui/views/AboutView.test.ts --sequence.seed=1796140262842`. Wait for the open request's `success` or `error` before closing it (C-10).

### Notes

Reviewed commit `63ef43e6169a8dd9e49247d555e1cdb8b61cdac5`. The targeted library, storage, Today, Topics and Study unit suites passed all 62 tests. Chromium checks used the scratch production build of that commit and repository demo fixtures.

## Round 2

Reviewed: 29ab94ff7d73
Verdict: changes requested

- F1: not fixed — the transactional checks reject writes while the pack is absent, but a queued draft from the removed installation is accepted after reinstalling the same pack ID. In Chromium, delay Study's draft timer in a tab that has yet to receive the removal notice, remove and add the demo in another tab, then release the old timer. The deleted answer appears in `drafts` again. The check at `src/storage/db/store.ts:421` needs to distinguish the two installations.
- F2: not fixed — Today waits for a successful read and the transaction enforces own-book eligibility. An already-open Study offer remains actionable during a pending refresh at `src/ui/study/unit.ts:139`. In Chromium, hold that read on a clean copied demo link, click the visible offer, then let the read succeed. The store declines the call while loading at `src/ui/library/library.ts:81` and Study stays on «Загружаем демо-книги…» with an unusable button. Derive the visible offer from the current library status and settle the action for every outcome at `src/ui/study/unit.ts:112`.
- F3: not fixed — automatic repair checks the original snapshot, but its retry in `src/ui/components/DemoBooks.vue:34` calls `addDemo` without it. In Chromium, let repair of a partial demo fail in two tabs, click «Попробовать ещё раз» in A with the PDF request held, confirm removal in B, then release the request. The retry follows the unrestricted-by-snapshot add path in `src/storage/db/store.ts:280` and reinstalls the demo. Keep the original precondition for retries of repairs.
- F4: not fixed — stored IDs keep the removal action visible after a failed repair, but `src/ui/components/DemoBooks.vue:114` disables it while reading. Chromium cannot start removal while the stale pack's PDF request is pending in that tab. Allow removal while a repair is pending and let its transactional precondition reject a late write.
- F5: fixed
- F6: fixed
- F7: fixed

### F8 Repairing a demo blocks opening an unrelated own book

Severity: critical

`src/ui/library/library.ts:157` awaits the background repair inside the shared load, and `src/ui/study/unit.ts:83` awaits that load before opening any unit. In Chromium, store a valid own pack and a damaged demo pack, hold the demo PDF request, then open the own unit from its visible Today card. Study remains on «Открываем раздел…». The own unit opens as soon as the unrelated request fails. Let a readable own unit open independently of network repair of the demo (PROD-011).

### Notes

Reviewed commit `9450714229d6f140855a557b853661c5134da048`. The targeted suites passed all 71 tests, and About passed all 4 tests with the original failing seed `1796140262842`. Chromium reproductions used the scratch build of the reviewed commit and repository demo fixtures.

## Round 3

Reviewed: 82d413b7ee0b
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed
- F8: fixed

### F9 A stale confirmation erases progress from a new demo installation

Severity: critical

`src/ui/components/DemoBooks.vue:39` retains the confirmation as a boolean across library updates. At line 66 it calls `removeDemo`, which deletes the demo IDs at `src/ui/library/library.ts:216` without checking the installations the question was opened for. In Chromium, open the confirmation in A, remove the demo in B, and wait for A to show the clean offer. Add the demo in B and check an answer. A shows the original «Да, убрать» again, and activating it erases the new packs and the new attempt. Close the question when that installation changes and check the confirmed installation in the removal transaction (PACK-007).

### F10 An outdated demo whose repair could not be saved has no retry

Severity: critical

`src/ui/components/DemoBooks.vue:23` requires a readable or unreadable demo summary before showing the action for a stored demo. `keptDemo` omits valid older packs from both lists. In Chromium, store both demo packs at an older valid version and refuse writes to `packs` on reload. The PDFs read and the card reports that it could not save the books and asks to try again. Its only button is «Убрать демо». Offer a retry of the failed repair using its installation precondition (DATA-004, PACK-004).

### Notes

Reviewed commit `848003fecdd76da995e90b022d02c6394eb968e1`. All 78 targeted unit tests passed. The installation tests cover legacy packs without markers and reject delayed writes after reinstalling. The current build reproduced F9 and F10 in Chromium.

## Round 4

Reviewed: a1f7d9038119
Verdict: approved

- F9: fixed
- F10: fixed

### Notes

Reviewed commit `2c65ef045088ff4fb8472db2d2d53a4e182b7680`. In Chromium, the old confirmation closed on refresh. Submitting it before a refresh preserved both newly installed packs and a fresh attempt. After a refused repair write, retry saved both valid outdated packs once writes were allowed. All 74 targeted storage, Today and Study unit tests passed.

## Round 5

Reviewed: 99f1d9388eb9
Verdict: approved

### Notes

Reviewed commit `3ad6c3da920f643a345d6425af81d330980dcaff`. The PACK-004 test now reloads the document after routing to Start and waits until IndexedDB returns both updated packs. The assertions still check Russian theory and help in storage, visible help, and the completed exercise and unit progress. The test passed all 12 runs in Chromium against the scratch production build.
