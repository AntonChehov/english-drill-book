# Proposal

## Why

The app can verify and save the Golitsynsky PDFs. It needs to turn the exercises and answer key into a local content pack before Study can use them.

## What Changes

- Offer «Прочитать и добавить» after the Golitsynsky selection is saved. Build a pack from the text layer of the verified Golitsynsky 9th-edition PDFs. Match exercises and their keys by printed IDs and keep references to the source pages.
- Validate the pack before saving it. Save the pack and both PDF references in one transaction. A checksum, read, pairing, validation or write failure leaves the prior selection, library and progress intact.
- Show the added book in the library and report import failures in Russian. Use original fixtures for automated tests.

## Requirements

This large change covers local pack construction for one edition in PACK-005, pack validation (PACK-001), and rechecking the input at the extraction boundary (PACK-006). Study from the new pack, reading the Murphy editions, answer confidence and review (PACK-008), and key corrections (PLAY-022) follow separately.

## Capabilities

### Modified Capabilities

- `content-packs` gains local conversion of the verified Golitsynsky PDF pair.

## Impact

The PDF reader, pack builder, own-book form, library and local storage. This change uses the installed PDF.js.
