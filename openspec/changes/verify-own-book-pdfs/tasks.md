# Tasks

## 1. Verify selected PDFs

- [ ] 1.1 Register the owner-confirmed SHA-256 for both Murphy PDFs and both Golitsynsky files under their edition and document role. Test profile coverage and hash format (PACK-006).
- [x] 1.2 Reuse the browser digest helper to check each file locally before saving. Test matching hashes, wrong edition, swapped exercise and key files, and file read failure with original fixtures (PACK-006).
- [x] 1.3 Show role-specific Russian feedback in the form and keep the save and retry actions accessible. Browser-test a successful save, refusal without replacing a prior selection, and recovery by choosing the correct file (PACK-006).
