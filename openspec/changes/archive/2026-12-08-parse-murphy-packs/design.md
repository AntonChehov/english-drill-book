# Design

## Context

The library already commits a validated pack and its file references together. The Study page selector and renderer currently recognize Golitsynsky as the local source by pack ID.

## Goals / Non-Goals

**Goals.** Read both supported Murphy layouts with one pure reader, build stable packs, and reuse the existing import and Study flows.

**Non-goals.** PACK-008 review, progress export, Murphy permission recovery, OCR and additional editions.

## Decisions

- **Use one Murphy reader with two profiles.** Keep edition metadata, expected unit and exercise IDs, page regions and structural rules in the profiles. Split the single PDF into material and key regions. Associate by printed unit, exercise and item IDs so page breaks cannot shift the answers. Preserve stable IDs and page references. Use existing exercise representations for keyed responses and genuinely open prompts. Reject unexplained omissions, duplicates or ambiguous pairings.
- **Reuse the verified import boundary.** Select the reader and required PDF roles from the saved edition. Pass the exact verified bytes to the existing lazy PDF.js reader and validate the resulting pack before the existing atomic write. A retry must keep prior progress addressable. Use the distinct edition IDs and the existing `book` reference role. Test a refused write and a same-edition reimport over an existing completed exercise (C-05, C-08, C-11). No runtime dependency is added (C-12).
- **Resolve the page source once.** Use the local PDF role and file reference appropriate to the pack. Murphy uses its `book` PDF for both unit and exercise page references. Preserve the existing Golitsynsky exercise source and demo asset paths. Exercise navigation uses the exercise reference even when the unit also includes theory pages. Preserve the existing Golitsynsky permission recovery. Test the keyboard flow and page navigation in the existing browser suite (C-07, C-11).
- **Check with original fixtures.** Include separate synthetic documents for the two supported layouts and exercise the import-to-Study flow offline, origin isolation and storage growth below 5 MB. Run the existing build and Lighthouse gates. Verify the supported PDFs locally and report structural counts and failure categories only (C-01 through C-04, C-06).

## Risks / Trade-offs

The hash pins each supported PDF, but its text layer can still present wrapped items or numbering that resembles an ID. Local calibration must establish the actual structural rules for both editions. Synthetic fixtures cover each confirmed boundary case.
