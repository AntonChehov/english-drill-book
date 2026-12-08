## Context

Today mounts the own-book form and the library store already distinguishes installed books from books the app could not read. The form stores the file selection before it builds a pack. A saved selection by itself does not mean the book has been installed.

## Decisions

- Add a hash-based Library route reachable from the desktop and compact navigation. Keep the first-launch demo and own-book offers on Today. Link directly to the Library form from the initial offer. The Library lists own books and their study links, while the existing Today study links remain reachable.
- Reuse the existing own-book form and button styles, with a clear visual order for selecting, saving, and importing. Keep the native edition selector and file chooser. Display a text level in options and a coloured level label next to the selected edition and the installed Murphy books. File names wrap on narrow screens.
- Derive eligible edition IDs from the current library snapshot. Readable and unreadable stored packs both count as present. Hide an edition only after the pack is stored and offer it again if its pack is removed. This design adds no book-deletion action.
- A previously saved selection can reopen if its edition is still available. If its edition is already installed, the next available edition starts with empty file fields. Preserve the saved file references and the existing distinction between clearing a selection and removing a pack.
- Keep the add action and picker out of the ready state while installed edition data is unknown or unavailable. Preserve normal focus and announce a successful import even when the available options change.

## Verification

Exercise first launch, an existing installation, single and multi-PDF editions, addition without a refresh, reload, removed and unreadable packs, and no eligible editions. Check keyboard focus and the mobile navigation in both themes. Use only original fixture material.

