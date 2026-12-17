# Tasks

The owner's core is the IndexedDB merge (1.2). Delegate the remaining tasks.

## 1. Transfer boundary

- [ ] 1.1 Extend the version 1 schema with optional Coach fields, generate its validator and export a consistent, allowlisted snapshot. Test legacy compatibility, validation, and the inclusion of learner corrections without extracted keys, packs, handles, drafts or internal settings (`@req DATA-007`).
- [ ] 1.2 Implement atomic merge and cache invalidation. Test a conflicting ID, repeated import, union of ticks, settings opt-in, rollback, concurrent writes and progress imported before the first installation of its pack (`@req DATA-008`).

## 2. Learner controls and storage protection

- [ ] 2.1 Add the Russian data section with download, conditional share, local file import and accessible status. Test keyboard access, unsupported sharing, cancellation and invalid-file handling (`@req DATA-007`, `@req DATA-008`, `@req DATA-013`).
- [ ] 2.2 Request persistence after the first committed item or text check and show the one-time and export warnings with the export action. Test granted, denied, missing API, failed check and repeat checks across reloads or tabs (`@req DATA-011`, `@req DATA-014`).

## 3. Round trip

- [ ] 3.1 Export and restore offline across independent browser profiles. With the same books, settings and date, compare Today and Topics, including Coach edition, focus, completion and checklist ticks (`@req DATA-009`).
