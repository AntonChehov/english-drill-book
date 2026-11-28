# Design

## Context

Today reads the Pinia library and shows an own-books placeholder. IndexedDB is at version 2. C-03 requires the PDF to stay where the learner keeps it. See [the proposal](proposal.md) for this change's scope.

## Decisions

- **Read-only file handles.** Use `showOpenFilePicker` from each PDF button, with a PDF filter. Feature-detect the picker before showing the action. Ordinary file inputs only provide a file for the current selection. Copying those bytes into IndexedDB or the origin's private file system would violate C-03. Chrome and Edge on desktop are the proposed supported targets, following the file-reference approach described by BOOK-007 and BOOK-014.
- **One saved selection.** Keep the last selection as one IndexedDB record containing its edition ID and the complete document-role-to-handle set. A single write replaces it and a single delete clears it. Mounting the form restores the saved names without opening the files or requesting permission. Changing the edition clears the form's unsaved handles. Closing the form or cancelling the picker leaves the saved record alone. The form reports success after the transaction commits. The packs and progress remain in their existing stores.
- **Use the existing Today and storage boundaries.** Keep edition and role data in the domain, browser file access and IndexedDB in storage, and the form on Today. The Pinia library continues to count only added packs. Load the saved selection when opening the form. The work uses no new runtime dependency and does not load the PDF worker.
- **Additive migration.** Add the selection store in version 3. Migrations 1 and 2 and their data stay intact. Use the existing newer-schema refusal when an older app opens a database upgraded by this release.

## Verification

- **C-01–C-04:** Use original fixture material. Check requests and stored data during selection. Confirm that the stored values are handles and that reopening the form restores the selection while offline after the first load.
- **C-05:** Upgrade fixtures from versions 1 and 2 and compare their previous records. Test reopen, replacement and deletion of the selection and atomic failure of a replacement.
- **C-06, C-07, C-19:** Run existing budgets and accessibility gates. Cover keyboard use and focus return on Today, including when the file picker is unavailable. Browser tests can substitute the picker at its boundary. Verify native picker and real handle persistence separately in a supported browser.
