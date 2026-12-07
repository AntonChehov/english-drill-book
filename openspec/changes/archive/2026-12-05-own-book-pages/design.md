# Design

## Decisions

- Use the saved pack's `getPackDocuments(pack.id).exercises` handle. The import selection can be cleared or replaced independently. Resolve the exercise role explicitly. For existing Golitsynsky units, derive the ordered, deduplicated page set from exercise references. Deriving on read lets stored packs work immediately. Demo units keep using their existing explicit page ranges and static loader.
- Add a local-file entry point to the existing PDF.js renderer. Supply bounded `File.slice` reads through the PDF.js range transport with streaming and prefetch disabled. PDF.js can still read the structural data it needs to locate pages. A whole-file buffer would read the full book before drawing. Reuse the lazy worker and the existing page panel, viewport drawing and text layer.
- Keep the open local document within Study's pages lifecycle. Cancel or ignore superseded reads, release the document and worker on teardown, and surface a range-read failure through the panel. Reuse the open document for pages from the same file while the panel stays mounted. A global cache would keep private file reads alive after the learner leaves Study.
- Resolve the handle and permission state before enabling the recovery action. Request read access directly from the button's activation so the browser can show its prompt. When access is granted, reopen the current unit; if declined, keep the action available. Distinguish permission from a missing reference or an unreadable file so a prompt is offered only for access recovery. Keep this state in the panel, independent of answers and persistence.

## Verification

- C-01 to C-04. Use an original fixture for committed browser tests. Reload offline with the saved pack and no import selection, see a drawn page, and answer an exercise. Check that viewing makes no PDF network request or storage copy.
- DOC-004 and C-06. Verify bounded local reads and visible-page drawing. Measure first-page time on the reference machine and run the existing initial bundle and Lighthouse gates.
- C-07, C-11 and C-13. Test keyboard page jumping and permission recovery on Chromium, name both requirement IDs in tests, and run the existing demo browser regressions.
