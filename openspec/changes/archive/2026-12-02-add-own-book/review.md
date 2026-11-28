## Round 1

Reviewed: 819caef2f694
Verdict: changes requested

### F1 Replacing a PDF retains the previous save confirmation

Severity: critical

`src/ui/components/OwnBook.vue:67–71` replaces the displayed handle without clearing the success message. In Chromium, save `original-1.pdf`, then choose `original-2.pdf` for the same edition. The form shows `original-2.pdf` next to «Выбор сохранён.». Reload and reopen the form to see `original-1.pdf` again. DATA-004 requires the confirmation to describe the selection that has committed. Clear the confirmation when a successful pick changes the selection.

### F2 Saving moves keyboard focus off the form controls

Severity: critical

`src/ui/components/OwnBook.vue:82–92,151` disables the focused submit button during the write and never restores focus. In Chromium, submit using Enter and wait for commit. Focus drops to `BODY`, leaving the learner without a visible focus indicator. Force an asynchronous IndexedDB transaction abort and focus stays on `BODY` after the error. Enter no longer retries the save. Keep focus on the control or restore it after completion, including failure (C-07).

### F3 The native picker saves files with other extensions as PDFs

Severity: critical

`src/storage/pdf/picker.ts:21–25` offers the native All Files option and returns the selected handle without checking its name. In desktop Google Chrome, switch the picker to All Files, choose the repository's `package.json`, save, reload, and reopen the form. It restores `package.json` as the chosen book. Restrict the picker to PDF and reject a returned filename with another extension before updating the form (PACK-005). File contents and digest are outside this slice.

### F4 Migration evidence mislabels the schema version

Severity: minor

`src/storage/db/fixtures/version-3.json:2` labels the new fixture as version 2. `src/storage/db/migrations.test.ts:89,103` labels opening the current fixture as an upgrade, and labels a version 1 to 3 assertion as an upgrade to version 2. Correct the fixture description and align the test names with what they exercise.

### Notes

F1–F3 were reproduced on f36d705. The corresponding form and picker are absent at base c4e4c06. F4 is present in the change's migration evidence. The open form with both required files missing passed axe for serious and critical violations in light and dark.

## Round 2

Reviewed: d43561a0c449
Verdict: changes requested

- F1: fixed
- F2: fixed
- F3: fixed
- F4: fixed

### F5 Failed reads and clears leave the keyboard without focus

Severity: critical

`src/ui/components/OwnBook.vue:32–53,101–119,128,159` disables the focused open or clear button during its storage request. The failure path re-enables the button without restoring focus. In Chromium at 7268274, focus each button and activate it with Enter while aborting its own-book IndexedDB transaction asynchronously. After the Russian error appears, focus remains on `BODY` and the next Enter does nothing. Apply the save operation's focus preservation to these retry paths too (C-07, PROD-007).

### Notes

Repeated the replacement, rejected file, reload, and save retry checks in Chromium on 7268274. The new browser regression tests cover those paths. The native Chrome check supplied by the implementer also restored a genuine PDF handle after rejecting a JSON file. The migration test now distinguishes older fixtures from the current one. F5 was reproduced on this change. The own-book form is absent at base c4e4c06.

## Round 3

Reviewed: f5f541c23104
Verdict: approved

- F5: fixed

### Notes

Verified in Chromium on 6a14351 that Enter retries an aborted read, save, or clear. Successful reads and clears transfer focus when the triggering button disappears and preserve focus when the learner has moved to navigation. The browser regression also covers focus moved during a failed read or clear.
