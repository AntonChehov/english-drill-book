# today Specification

## Purpose
What the learner is offered to do on opening the app.

## Requirements

### Requirement: PROG-014 The units of the added books

Today SHALL list the units of each added book in order, with their done counts and links to Study; while a program is active, below it.

#### Scenario: Units lead to Study

- **GIVEN** the demo books are added
- **WHEN** the learner chooses a unit on the start screen
- **THEN** Study opens for that unit

#### Scenario: Done counts

- **GIVEN** the learner completed two exercises of unit 1
- **WHEN** they return to the start screen
- **THEN** unit 1 shows two of three done, and the book shows its total

#### Scenario: Where to continue

- **GIVEN** unit 1 is finished and unit 2 is not
- **WHEN** the start screen is shown
- **THEN** unit 2 is marked as the one to continue

#### Scenario: Below the program

- **GIVEN** the demo books are added
- **WHEN** Today is shown
- **THEN** the book cards follow the goal card, the today card and the daily checklist

### Requirement: PROG-005 Today's topic

Today's topic SHALL be the focus topic if one is set and not passed; otherwise the first topic in order that is not passed. When every topic is passed, Today SHALL say the program is complete.

#### Scenario: The first topic not passed

- **GIVEN** no focus is set, topic 1 of the demo program is passed and topic 2 is not
- **WHEN** Today is shown
- **THEN** today's topic is topic 2

#### Scenario: Not passed is not the same as not started

- **GIVEN** no focus is set, topic 1 is in progress and topic 2 is passed
- **WHEN** Today is shown
- **THEN** today's topic is topic 1

#### Scenario: The focus topic

- **GIVEN** topic 3 is the focus and is not passed, and topic 1 is not passed
- **WHEN** Today is shown
- **THEN** today's topic is topic 3

#### Scenario: A passed focus

- **GIVEN** topic 3 was chosen as the focus and has since been passed, and topic 1 is not passed
- **WHEN** Today is shown
- **THEN** today's topic is topic 1

#### Scenario: A focus the program does not have

- **GIVEN** the stored focus names no topic of the demo program
- **WHEN** Today is shown
- **THEN** today's topic is the first topic not passed

#### Scenario: Program complete

- **GIVEN** every topic of the demo program is passed
- **WHEN** Today is shown
- **THEN** Today says «Программа пройдена: все темы зачтены.» and shows no topic

### Requirement: PROG-006 What Today shows

Today SHALL show full-width goals and ladders above topic and exercise states beside checklist and book progress (stacked on narrow screens). Coach SHALL show one A2 → B2 goal, current level, whole percentages and completed/total Murphy units per level; topic and status without level tag, book, unit, two steps with counts, unit/drill links, total drills if more than needed, weak-match notes and «Открыть юнит» at the first unfinished required exercise.

#### Scenario: A fresh start

- **GIVEN** the demo books were just added
- **WHEN** Today is shown
- **THEN** it shows the goal «A1 → A2», the level «ниже A1», a row per level with «пройдено 0 из 2 тем», and today's topic «Глагол to be: am, is, are» at A1, «не начата», with step 1 «сделано 0 из 3» and step 2 «сделано 0 из 2 нужных» and the note «Для зачёта темы достаточно 2 из 3.»
- **AND** a card «Другие дела дня» with the three blocks of the demo program, none ticked

#### Scenario: Progress shown

- **GIVEN** the three exercises of unit 1 of the course and two drill exercises of topic 1 are done
- **WHEN** Today is shown
- **THEN** the row A1 reads «пройдено 1 из 2 тем», the level is «почти A1», and today's topic is the second

#### Scenario: Steps lead to Study

- **GIVEN** Today shows demo topic 1 and nothing is done
- **WHEN** the learner chooses «Открыть раздел», exercise 1.2 of step 1, or «Упр. 1.2» of step 2
- **THEN** Study opens in the same window at exercise 1.1 of the course, at exercise 1.2 of the course, or at exercise 1.2 of the drill book

#### Scenario: The main action goes where the topic goes on

- **GIVEN** demo exercise 1.1 of the course is done
- **WHEN** the learner chooses «Открыть раздел»
- **THEN** Study opens at exercise 1.2 of the course; once unit 1 of the course and drill 1.1 are done, it opens at exercise 1.2 of the drill book

#### Scenario: More drills than needed

- **GIVEN** the three drill exercises of demo topic 1 are done and none of its course unit
- **WHEN** Today is shown
- **THEN** step 2 reads «сделано 2 из 2 нужных», not «3 из 2»

#### Scenario: The focus after adding the demo

- **GIVEN** the learner adds the demo with the keyboard
- **WHEN** the books are stored
- **THEN** the focus is on the heading «Сегодня», and the next Tab reaches «другая тема», then «Открыть раздел»

#### Scenario: Not by colour alone

- **GIVEN** demo exercise 1.1 of the course is done and 1.2 is not
- **WHEN** Today is shown
- **THEN** each exercise link says by a sign and its accessible name whether it is done, and each level's share is given as text beside its bar

#### Scenario: The checklist when the program is complete

- **GIVEN** every demo topic is passed
- **WHEN** Today is shown
- **THEN** it says the program is complete and still shows «Другие дела дня»

#### Scenario: A finished Murphy book beside an unfinished one

- **GIVEN** both Murphy books are added and all topics in the selected book are passed
- **WHEN** Today is shown
- **THEN** the Coach shows that book as complete and keeps the checklist, without recommending a topic from the other book

#### Scenario: Today's unit has a weaker match

- **GIVEN** the selected Murphy unit is one of the 16 weaker matches with available drills
- **WHEN** Today shows that unit
- **THEN** its lead work and progress, Golitsynsky drill links, and a visible note «Тема может не совпадать с упражнениями» are shown

#### Scenario: Coach before the drill book is added

- **GIVEN** a Murphy book is installed without Golitsynsky
- **WHEN** Today is shown
- **THEN** Coach offers the Murphy exercises and explains that Golitsynsky can be added for practice

### Requirement: PROG-013 One active program

At most one program SHALL be active. Coach SHALL remember the chosen Murphy book but keep one shared goal independent of selection and demo without activating another program. «Прогресс по учебникам» SHALL show passed/total and a bar per installed Murphy edition, offer keyboard and pointer selection and mark it visibly and by accessible name. Without a program, Today SHALL offer added units directly or, with no books, only PROD-002 offers.

#### Scenario: The demo program is active with the demo books

- **GIVEN** the demo books are stored
- **WHEN** Today is shown, also after a reload
- **THEN** the demo program's goal and today cards are shown above the book cards

#### Scenario: Own books only

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown
- **THEN** its units are listed with their done counts, and Coach with its goal appears if and only if a supported Murphy edition is stored

#### Scenario: The demo removed beside an own book

- **GIVEN** the demo and an own book are stored
- **WHEN** the demo is removed
- **THEN** the demo goal and today cards are gone and the own book's units stay; any Murphy Coach stays

#### Scenario: No books, no program

- **GIVEN** a clean browser
- **WHEN** Today is shown
- **THEN** there is no goal card and no today card, only the offers of PROD-002

#### Scenario: One book selected while the demo is installed

- **GIVEN** both Murphy books and the demo are installed
- **WHEN** the learner selects the other Murphy book and reloads Today
- **THEN** only the chosen Murphy book appears in the Coach, the demo remains unchanged, and the daily checklist appears once

#### Scenario: The edition choice cannot be saved

- **GIVEN** the browser refuses the edition selection write
- **WHEN** the learner chooses another edition
- **THEN** the previous selection remains active and an alert offers another attempt

#### Scenario: Switching between editions with different progress

- **GIVEN** the demo and both Murphy books are installed with 30 completed A1 units across the two books
- **WHEN** the learner selects the second book and reloads offline
- **THEN** the Murphy A1 rung stays at 30 of 60 and 50%, and the demo goal is unchanged

### Requirement: PROG-009 The daily checklist

The daily checklist SHALL be per calendar day in the device's time zone. Ticks SHALL be stored for the day and start empty the next day. Coach SHALL show five blocks with hints: «Слова», «Слушание», «Чтение», «Говорение» and «Письмо». The demo alone SHALL retain its three blocks; when both are shown, the single checklist SHALL use the Coach blocks.

#### Scenario: A tick is kept for the day

- **GIVEN** Today shows «Другие дела дня» for the demo without Coach
- **WHEN** the learner ticks «Прочитать страницу текста на английском» and reloads the page
- **THEN** that block is ticked and the other two are not

#### Scenario: The next day

- **GIVEN** a block was ticked on 23 November
- **WHEN** Today is shown on 24 November in the device's time zone
- **THEN** no block is ticked

#### Scenario: The day of the device

- **GIVEN** the device's time zone is three hours ahead of UTC
- **WHEN** a block is ticked at 22:30 UTC on 23 November
- **THEN** the tick belongs to 24 November

#### Scenario: The tick could not be kept

- **GIVEN** the browser refuses the write
- **WHEN** the learner ticks a block
- **THEN** the block stays unticked, a message beside the list says the tick could not be kept, and ticking again after the fault is gone keeps it

#### Scenario: The demo and Coach share the checklist

- **GIVEN** the demo and a Murphy book are installed
- **WHEN** Today is shown
- **THEN** there is one checklist with the five Coach blocks

### Requirement: PROG-018 Today answers the pointer

On a device with a pointer, Today SHALL highlight the item under the pointer by its background: each step of today's topic and each rung of the level ladder. It SHALL show no tooltip for them.

#### Scenario: A rung under the pointer

- **GIVEN** Today shows the goal card
- **WHEN** the pointer rests on the rung A1
- **THEN** that rung's background differs from the rung A2's, and returns when the pointer leaves

#### Scenario: A step under the pointer

- **GIVEN** Today shows today's topic
- **WHEN** the pointer rests on step 2
- **THEN** step 2's background differs from step 1's

#### Scenario: No tooltip

- **WHEN** the pointer rests on a rung or a step
- **THEN** no tooltip appears and no element of the goal or today card has a `title`

### Requirement: PROG-007 Today's topic opens Study

Opening today's topic SHALL lead to Study in the same window, at the topic's first unfinished step (PLAY-017), and Study SHALL offer a way back to Today.

#### Scenario: At the course step

- **GIVEN** today's topic is topic 1 and nothing is done
- **WHEN** the learner chooses «Открыть раздел» on Today
- **THEN** unit 1 of the course opens in the same window at exercise 1.1, with step 1 marked «сейчас»

#### Scenario: At the drills step

- **GIVEN** today's topic is topic 1 and every exercise of unit 1 of the course is done
- **WHEN** the learner chooses «Открыть раздел» on Today
- **THEN** unit 1 of the drill book opens at exercise 1.1, with step 2 marked «сейчас»

#### Scenario: The way back

- **GIVEN** Study was opened from Today
- **WHEN** the learner chooses «Сегодня» in the top bar
- **THEN** Today is shown in the same window with the work done in Study counted
