# 08 — Interface reference

## Purpose

The owner's private predecessor of this app — a coach and two book readers — is used daily and its screens work. The public app follows their layout and flow instead of inventing new ones. This file describes those screens as the model. It holds no book text; names of screens and buttons are the predecessor's own.

Where a requirement of `01` – `07` says otherwise, the requirement wins and this file is corrected.

## The frame

A top bar on every screen: the app's name on the left, leading to Today; then the sections **Сегодня**, **Темы**, **Ошибки**; the current section is marked. Content sits in a centred column of cards on a quiet background. One accent colour; states are shown by colour and by a word or a sign, never by colour alone.

On a narrow screen the top bar gives way to a compact bar fixed to the top of the screen, which slides out of view on a scroll down and back in on a scroll up (PROD-012). In Study it holds the unit's navigation: **‹**, the unit, **›** and the list of units. A unit with every exercise done is shown in green with a check mark that is drawn in when the last exercise is finished; so is a book with every unit done.

## Сегодня (Today)

On a clean start, two cards offer the demo and adding own books (where file selection is supported).

With the demo added, its goal card shows the current level and level ladder. Its Today card shows the topic and two steps with links to exercises. The daily checklist and book cards follow. **Убрать демо** asks for confirmation inline before deleting the demo and its progress.

With either supported Murphy edition, one full-width goal card shows A2 → B2, the current level and a ladder from A1 to B2. Each rung gives the percentage and count of completed units out of all units at that level across both books. The card explains that B2 requires completing both Murphy books. The demo goal remains separate.

Coach shows **Сегодня** without a topic level tag: the book and unit, topic, the Murphy and Golitsynsky steps with counts and exercise links, the next action, any weaker-match note and the topic status. Before the drill book is added, the card explains how to add it; passed topics and optional practice remain visible. **Прогресс по учебникам** shows passed and total topics and a bar for each installed edition. Selecting an edition makes it the remembered Coach book without changing the shared goal.

On wide screens Today is on the left and **Другие дела дня** and book progress are on the right; on narrow screens they stack. The demo goal spans the full width. Coach has five daily blocks with hints: words, listening, reading, speaking and writing. The demo alone has three; when both are present the shared checklist uses the five Coach blocks. Ticks are kept per day.

Own books are listed alongside the demo when both are stored. Once an own book is stored, the demo is no longer offered and adding books is available from the Library section.

## Темы (Topics)

A filter (all, not passed, by level) and, per book, a card listing its topics in the book's order. A row: "юнит N", the title, the level tag, and the state — "✓ пройдена" or the counts "done/total · drill done/needed". The current topic is marked. Choosing a row makes it the focus and returns to Today.

The public app groups the topics by level instead of by book, without the filter (PROG-008), and a passed topic cannot be chosen.

## Занятие (Study)

One screen for a unit, in two parts side by side:

- **Left, wide: the pages** of the unit from the book's file, one under another, scrolling. Above them a header with **Увеличить** and **Уменьшить** (50 % to 300 %, as a share of the panel's width), the zoom level, **По ширине** (back to 100 %) and **Скрыть страницы**; the zoom is kept for each book (DOC-002). Under the last page **Следующая страница** and above the first **Предыдущая страница** add one page of the book each press, up to its first and last page (DOC-003). The text of a page can be selected and copied (DOC-009).
- **Right, narrow: the panel.** A card **Упражнения** with a one-paragraph hint on how answers are compared, then each exercise of the unit as a block. Before that card, when the pack explains the unit, a foldable block **Объяснение** with the explanation, open when the unit opens (PLAY-020).

The top bar of this screen carries the navigation of the book: the book, **‹** and **›** for the previous and next unit, a list of units in which each unit shows how many of its exercises are done, and a quiet status of saving. The zoom is not here: it is in the pages panel.

**An exercise block:**

- A head with the exercise's number, which scrolls the pages to where the exercise is printed, and the score "ok / total", highlighted when full. Then the book's task and, when the pack has it, what to do in the learner's language (PLAY-020).
- One row per item: its number, an input, and a place for the outcome under it. Spell-check and auto-completion are off. **Enter** moves to the next input and, on the last one, checks the exercise.
- Typing in an input clears that item's outcome.
- Buttons under the items: **Проверить** (primary) and the secondary actions; in the public app, **Выполнить упражнение**, which marks the exercise done without its answers, until it is done (PLAY-021).
- After a check each row shows its state: "✓" for correct; "≈ почти" with advice to check the spelling; "✗" for wrong. Items left empty are not judged.

Where the predecessor differs from the requirements and the requirements win: it shows the key of a wrong item at once and has "Показать ключ" for the whole exercise (PLAY-004 and PLAY-007 allow the key of one item, on request); it has "Сбросить" that forgets the results (PLAY-010 and the attempt log keep them).

In the public app a unit that belongs to a topic of the active program shows, under its title, the topic and its two steps, «1. Курс: правило и упражнения» and «2. Сборник упражнений: практика»: the current one marked «сейчас», the other a link (PLAY-017). When every exercise of the course unit is done, a card below the exercises offers «Перейти к практике». In step 2 the pages panel has a switch, «Сборник упражнений» and «Курс: раздел N», that shows the course unit's pages in place of the drill book's (PLAY-018).

From 1024 px a separator between the two parts, dragged with the pointer or moved with the arrow keys, Home and End, sets how much of the row the pages take, from 30 % to 75 % (60 % at first); the split is kept. **Скрыть страницы** and **Скрыть упражнения** collapse a part to a narrow strip with one button that shows it again; only one part is collapsed at a time, and the choice is kept (DOC-006).

On a narrow screen the pages and the panel are stacked, and both are reachable; there is no separator and nothing is collapsed.

## Ошибки (Mistakes)

A list of the items whose latest outcome is wrong or almost, grouped by unit, each with what was typed and a link to its exercise. After version 1.0.

## Tone

Short Russian sentences, informal "ты" in the predecessor; the public app keeps the neutral "вы". No technical words.
