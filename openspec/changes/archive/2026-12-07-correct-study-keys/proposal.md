# Correct keys in Study

## Why

A key read from a learner's PDF can give a wrong verdict. Study needs a way to fix the key for future and past checks from the item where the error appears.

## What Changes

- Deliver PLAY-022. Add «Мой ответ верный» and «Исправить ключ» next to a checked item's result. Keep corrections on the device and apply them to earlier and future checks for that item.
- Extend the progress export contract to represent the learner's correction text. The export and import flow remains in M2 slice 3.
- The import review queue (PACK-008) and both Murphy edition parsers are separate changes.

This is a large change under the project process because it changes the progress data format.

## Capabilities

### Modified Capabilities

- `study` gains item-level key corrections.

## Impact

Study, checking and progress derivation, the IndexedDB attempt log and its cache, and the export JSON Schema.
