# Tasks

## 1. Read and validate the packs

- [x] 1.1 Calibrate both verified PDF layouts locally and record only structural rules and counts. Implement the Murphy reader and edition profiles. Test original layouts with wrapped items, matching identifiers, genuine open responses, and missing or ambiguous key matches (PACK-005).
- [x] 1.2 Route each saved edition through the verified-byte reader and existing pack validator. Test both edition routes, changed files, unreadable text and invalid packs (PACK-001, PACK-005, PACK-006).

## 2. Add books and open Study

- [x] 2.1 Enable the existing import action for Murphy. Save pack and file reference through the existing transaction. Test result messaging, a refused write, and a same-edition reimport that preserves a completed exercise (PACK-001, PACK-005, PACK-006).
- [x] 2.2 Render Murphy unit pages from the saved PDF and jump to the exercise page. Test both synthetic editions from import to offline Study, plus source isolation, storage growth below 5 MB, and the existing demo and Golitsynsky page flows (DOC-001, PACK-005).
