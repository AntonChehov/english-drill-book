## Round 1

Reviewed: 49627252e6fe
Verdict: changes requested

### F1 PDF.js teardown cannot finish after worker termination

Severity: critical

`src/storage/pdf/render.ts:132` starts `task.destroy()` and immediately terminates the worker. In the pinned PDF.js 6.5.438, `PDFDocumentLoadingTask.destroy()` first awaits setup, then `WorkerTransport.destroy()` sends `Terminate` and waits for its reply before clearing fonts, cancelling readers and removing the document message handler. The worker is already gone at that point. Also, closing Study after the document has opened calls `pdf.destroy()` while a size or draw may be awaiting a range. That path discards future range results without rejecting the promise those operations race against. Settle pending work on disposal and let the PDF.js teardown complete before terminating the external worker. The synchronous mock in `render.test.ts:29` cannot catch this ordering failure. Cover teardown after open with an asynchronous destroy and pending page work.

### F2 Exercise number offers a page jump while the PDF is unavailable

Severity: minor

`src/ui/study/StudyView.vue:101` enables exercise-number buttons from references alone for Golitsynsky. After access is declined, `src/ui/study/PagesPanel.vue:118` tries to scroll to a page inside the hidden list at line 179. The enabled control does nothing and gives no cue to the learner. Use the panel's existing unavailable state to turn off the page jump or direct the learner to the access action.

### F3 Demo drawings accumulate pending promise reactions

Severity: minor

`src/storage/pdf/render.ts:87` creates a pending `readFailure` for byte-backed demo books as well as local files. Each size, draw and text operation adds a reaction to that promise. For the demo it can never settle, and `src/ui/study/pages.ts:30` keeps the document for the app's lifetime. Repeated zooms and unit visits accumulate reactions. Keep range failure handling on the local path and detach it when each operation settles.

### Notes

Reviewed the complete committed change from `a34186b3e7424035d5f46a2a468b2b31bf335045` to `3de63710c269456b7218cf248d172598d4ddea16`. The change uses Vue 3.5, TypeScript, Vite and the existing PDF.js 6.5.438 dependency. `git diff --check origin/main...HEAD` passed. Browser and performance results are from the handoff.

## Round 2

Reviewed: 308ae7947e0a
Verdict: approved

- F1: fixed
- F2: fixed
- F3: fixed

### Notes

Reviewed the complete diff at `50d99bc94cd0c70c14d3bd281c9f1b492144bfed`. Disposal rejects pending local PDF work and waits for PDF.js teardown before terminating the worker. An unavailable exercise jump brings keyboard focus to the panel's recovery button or message. Completed local PDF operations remove their abort listeners, and demo operations skip that mechanism. The regression tests cover these paths. `git diff --check origin/main...HEAD` passed. Gate and browser results are from the handoff.

## Round 3

Reviewed: 5a9a1962a0ad
Verdict: approved

### Notes

Reviewed the complete diff at `9c6f5cc9ac6f8e27cbe1e2afcef4f9117c9acd19`. Application code, tests and approved artifacts match round 2. The lockfile scopes `cross-spawn` 7.1.1 to OpenSpec and reuses Lighthouse's `chrome-launcher` 1.2.3 for Lighthouse CI, removing the CLI's `glob` 7 dependency chain. Node 22 loads `Launcher.getInstallations` through the CLI's CommonJS import. `pnpm audit --audit-level=high` reported no known vulnerabilities and `git diff --check origin/main...HEAD` passed. The handoff reports a byte-identical production build and a passing three-run Lighthouse smoke test.
