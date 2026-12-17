## Round 1

Reviewed: e819d113f09b
Verdict: changes requested

### F1 A checklist toggle can erase ticks merged by another tab

Severity: critical

`src/storage/db/store.ts:555–565,904–908` and `src/ui/components/DailyChecklist.vue:37–49`: import unions the stored ticks atomically, but a Today tab can calculate a toggle from its old `ticks` before its asynchronous refresh sees the import. If import commits first, the queued `putDayTicks` then replaces its union with the stale list plus the toggle. Apply a single block change to the current stored day in one transaction, and return the committed ticks to Today. Cover concurrent import and a normal checklist edit, not just two imports.

### F2 Import accepts impossible dates that can break later Study writes

Severity: critical

`contracts/export.schema.json:69–73` checks the timestamp's shape, not calendar validity; `src/storage/db/transfer.ts:27–34` accepts it on that basis. A malformed timestamp near the year limit can normalize past year 9999 in `src/domain/study/time.ts:40–80`. The next key correction then feeds an out-of-contract timestamp to `newAttempt` (`src/ui/study/attempts.ts:245–260`). That throws while `keep` builds the attempt, before its retry/error handler (`:116–121`). Reject impossible dates before the import transaction, and handle dates that leave no room for a following attempt without an uncaught error.

### F3 The one-time storage warning can be missed on navigation

Severity: critical

`src/ui/persistence.ts:9–18` records a denial even if the learner leaves Study while the check or the browser request is pending. The only one-time notice lives inside the ready Study view (`src/ui/study/StudyView.vue:58–63,178–198`); if the request resolves on Today, a reload there loses the unshown notice and the stored outcome suppresses it on later checks. Show the notice in the persistent app frame (with an already-mounted live region), or keep it pending until it can actually be presented. Cover delayed denial after leaving Study.

### F4 Import can display a different theme from the one it committed

Severity: critical

`src/ui/components/ProgressTransfer.vue:65–75,103–105` reads the settings checkbox again after the asynchronous import, although the checkbox remains editable while the transaction runs. Starting with settings unchecked and checking it before the transaction completes can apply the file's theme to the page even though it was not stored. Use one captured choice for both the transaction and UI update, and lock the option while import is in progress.

### F5 The offline round trip depends on the real calendar day

Severity: critical

`e2e/progress-transfer.spec.ts:13–42,73–77` ticks a box on the source device's current day and expects it checked on the target's current day. `DailyChecklist.vue:23–28,42–47` looks up the local date on each read and write, so a run crossing midnight can fail despite a correct import (C-10). Fix the same local date in both pages before exercising the checklist. Also select a non-default Coach edition: the test currently ends with `essential-4`, the default in `src/ui/coach.ts:12–17`, so it would still pass if the selected edition were not restored.

### F6 The second-tab persistence assertion cannot observe a second request

Severity: minor

`e2e/progress-persistence.spec.ts:17–31,43–53` installs the counting stub only on `page`. The new tab uses the browser's real storage API, so the shared counter stays at one even if the new tab requests again. Install the stub at context scope and wait for the persistence decision to settle before asserting the count; covering overlapping first checks would also exercise the lock, not only the saved-setting short circuit.

### F7 Leaving About during export can leak the backup Blob

Severity: minor

`src/ui/components/ProgressTransfer.vue:20–37` revokes only a URL that exists at unmount. If the learner leaves during the snapshot read, `prepare` resumes after cleanup and creates a Blob URL with no remaining owner to revoke it. Stop preparation after the read if the view has unmounted, before materializing the backup file.

### Notes

The export allowlist and single IndexedDB snapshot keep local metadata and book data out of the backup. Generating the validator at build time also keeps runtime code generation out of the browser. Reviewed the full branch at `4b36f289bd` (Vue 3.5, Pinia, Vite); did not rerun the reported green static, focused, or Chromium checks.

## Round 2

Reviewed: a788bcfae097
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed
- F5: fixed
- F6: fixed
- F7: fixed

### F8 A manual theme choice can disagree with storage after import

Severity: critical

`src/ui/components/ProgressTransfer.vue:72–79` locks the import checkbox, but `src/ui/views/AboutView.vue:18–25,40–48` still allows manual theme changes while the import runs. If the learner selects light after a dark-theme import transaction starts, the manual handler applies light immediately and queues its write behind the import. The import then applies dark on completion, and the manual write commits light without reapplying it. The selected radio and displayed theme stay dark until reload, unlike the saved choice (PROD-005). Disable the theme controls during a settings import or coordinate theme application in commit order. Test the later manual choice against both the displayed and saved theme.

### F9 A no-op import still triggers a local storage refresh

Severity: minor

`src/ui/components/ProgressTransfer.vue:77–80` dispatches a synthetic `focus` even when `importProgress` returns `false`. The existing `onStoredDataChange` listener (`src/ui/storage.ts:51–66`) then reloads the library via `src/ui/App.vue:35–40`, contrary to the design's no-notification path for unchanged imports. Skip the refresh when the transaction reports no changes; keep the visible «Новых данных нет» status.

### Notes

Reviewed the full diff at `21d84a0472c3717f681d8c25a8c426417b24e9ac`. The new stale-checklist and delayed-denial tests exercise the real write and navigation paths. Independently ran five focused Vitest files (54 passed); did not rerun Chromium or the static checks.

## Round 3

Reviewed: 042df7c290b9
Verdict: approved

- F8: fixed
- F9: fixed

### Notes

Reviewed the full branch at `d46c8ab98958e8f1024262f18476918a594e77d1`. The settings import holds the shared theme lock until the transaction settles, including across About remounts. A repeat import with no changes reports its result without dispatching a refresh. The About regression covers both fixes. Did not rerun the reported green static, focused, or Chromium checks.

## Round 4

Reviewed: d3ac70c2211b
Verdict: changes requested

### F10 A previous import can report failure beside a successful retry

Severity: critical

`src/ui/components/ProgressTransfer.vue:4,20,74–106,146–147`: error feedback now survives remount, but the busy guard is per instance unless settings were selected. Start a progress-only import whose file read is pending, leave About, return, and import a valid file. If the old read subsequently fails, it writes the shared error next to the new success (the same happens if it fails between the new import clearing the error and committing). The learner cannot tell whether the current file was committed. Share the in-flight guard across remounts for all imports, or associate the displayed outcome with the latest selection. Test navigation during a delayed failed read followed by a successful import.

### Notes

Reviewed the full branch at `64a27f3cda12f6dfbaae27464e8deb921ab9abe1`. The new validation reasons still reject the file before any write, and the previous fixes remain intact. Did not rerun the reported green checks.

## Round 5

Reviewed: 46f8a53ab7c5
Verdict: approved

- F10: fixed

### Notes

Reviewed the full branch at `d029398733371f33f3f5dad13ff1865da04eb8ce`. All imports use the same guard across About remounts. The regression covers a delayed failure during navigation, the disabled picker, and a successful retry that clears the old error. Did not rerun the reported green checks.
