## Why

Once a learner has imported a book, Today should stay focused on studying. The import form needs to fit the app, distinguish the two Murphy books at a glance, and offer only editions that are missing from the library.

## What Changes

- Give the top bar a Library section. When no own book is installed, the primary add action on Today opens the form there directly. With own books installed, the Library is the entry point for adding another one.
- Style the edition selector, file picker, file names, form actions and feedback with the app's existing controls and colours.
- Label Essential Grammar in Use «Базовый уровень» in red and English Grammar in Use «Средний уровень» in blue. Use the same labels beside book titles and show the text in the edition selector.
- Offer only editions with no stored pack. Update the choices after a book is added or its pack is removed. Show a completion message when every supported edition is present.

## Capabilities

### Modified Capabilities

- `app-shell`: Library navigation and the first own-book action (PROD-002).
- `content-packs`: clear edition labels and availability based on installed books (PACK-005).

## Impact

Vue navigation and own-book controls, existing library state, and app-shell and import browser tests. No change to the PDF readers or storage format. The Today study dashboard is a separate patch.

