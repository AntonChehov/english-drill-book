## MODIFIED Requirements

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
