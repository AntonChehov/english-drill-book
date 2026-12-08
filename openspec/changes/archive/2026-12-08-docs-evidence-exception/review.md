# Review

## Round 1

Reviewed: 556a12aa9849
Verdict: changes requested

### F1 Align the documentation exception on naming a change

Severity: critical

`docs/constitution.md:48` says exempt PRs name no OpenSpec change, but C-18 says they need not name one. `scripts/pr-evidence.mjs:214–220` follows the latter: a README-only PR with `Requirements: None` and `Change: nonexistent` passes because the named change is ignored. Decide whether the line is forbidden or optional, make C-14, C-18 and the check agree, and cover a documentation PR whose description names a change.

### F2 Say when an exempt PR can leave draft

Severity: minor

`docs/process.md:35–36` tells the bot to mark a draft ready only after an approving review round and the archive commit. The exception waives both but does not say when to mark the PR ready, so the instructions can leave it in draft with the required evidence check skipped. State the ready-for-review path for eligible documentation PRs separately from the ordinary path.

## Round 2

Reviewed: ba014df1164f
Verdict: approved

- F1: fixed
- F2: fixed

### Notes

C-14, C-18 and the gate agree: an exempt PR names no OpenSpec change. The regression test checks that naming one fails the description check. The process now puts the draft into ready-for-review after static checks pass and the owner's text remarks are answered, without waiting for a review round or archive.
