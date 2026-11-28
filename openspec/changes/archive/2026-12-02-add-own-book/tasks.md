# Tasks

Tag tests with the applicable `@req` IDs. Use original fixture material.

## 1. Edition and file references

- [x] 1.1 Define the three editions and required document roles. Unit-test the one-file and two-file selections (PACK-005).
- [x] 1.2 Add a read-only PDF picker at the browser boundary. Test feature detection, cancellation and partial selections (PACK-005, PROD-002).

## 2. Local storage

- [x] 2.1 Add the version 3 store. Assert that upgrading fixtures from versions 1 and 2 preserves every existing store and record (DATA-005).
- [x] 2.2 Read, replace and clear the complete selection. Test reload, failed replacement, two connections and that only file references are stored (DATA-001, DATA-005, DATA-012, PACK-005).

## 3. Today

- [x] 3.1 Add the inline form and a compatibility message. Test clean and demo-only starts, missing files, saved selection, clearing, storage failure and retry (PROD-002, PROD-011, DATA-004, PACK-005).
- [x] 3.2 Exercise the flow by keyboard, after offline reload and in an unsupported browser. Check that requests carry no learner data and that existing library and progress stay intact. Verify native selection and IndexedDB handle reload in a supported desktop browser (PROD-002, PROD-003, PROD-007, DATA-001, PACK-005).
