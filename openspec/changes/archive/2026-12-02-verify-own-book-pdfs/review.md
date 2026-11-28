## Round 1

Reviewed: 168d96d127dd
Verdict: changes requested

### F1 Cover rejection of an incorrect key PDF

Severity: minor

`src/storage/pdf/verify-own.test.ts:28` swaps both Golitsynsky files, so the check returns at the exercises mismatch. The valid pair also passes if the verifier skips the key role entirely. An in-memory mutation that skipped keys left the tests green. Add a valid exercise PDF with a wrong key PDF and assert `{ role: "keys", reason: "mismatch" }`.

### F2 Observe the write after unmount

Severity: minor

`src/ui/views/OwnBook.test.ts:132` queues the IndexedDB read immediately after resolving verification. If the unmount guards are removed, the save awaits the store and queues the write after that read. The read can therefore find an empty store while the write still goes ahead. The test passed with both guards removed in memory. Flush the verification continuation, then assert that `putOwnBook` was never called.

### Notes

Reviewed the full local change at `f5b31d8` against stacked base `08323a9` (add-own-book). The three targeted unit test files passed, 7 tests total. The local hash covers this change on its stacked base.

## Round 2

Reviewed: b0efb4b2d03d
Verdict: approved

- F1: fixed
- F2: fixed

### Notes

Reviewed the full local change at `23a2d4e` against stacked base `08323a9` (add-own-book). All eight targeted unit tests passed. In-memory mutations that skipped the keys check and removed both unmount guards caused all three regression assertions to fail as expected.
