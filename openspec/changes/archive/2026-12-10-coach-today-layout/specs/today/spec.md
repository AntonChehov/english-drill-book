# Today delta

## MODIFIED Requirements

### Requirement: PROG-006 What Today shows

Today SHALL show the demo goal, level ladder with shares, topic exercise states and daily checklist. For Coach, it SHALL show today's topic (PROG-005), the selected book and unit, two steps with exercise states and counts, Study links to the lead unit and available drills, and «Открыть юнит» at the first unfinished required exercise. When more drills are listed than needed it SHALL show their total. Weaker matches SHALL keep links and show a visible note. Coach SHALL show the topic status without a goal, level ladder or level tag. Wide screens SHALL place Today beside the daily checklist and book progress; narrow screens SHALL stack them. The demo goal SHALL span the full width.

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

At most one program SHALL be active at a time. The Coach is not a second active program: it SHALL be shown when a Murphy book is added, using one installed Murphy edition selected by the learner, and SHALL remember the choice across reloads. «Прогресс по учебникам» SHALL list every installed Murphy edition with passed and total topic counts and a bar, and allow selection by pointer or keyboard. The selected edition SHALL be identified by a sign and an accessible name. With no active program, Today SHALL offer the units of the added books directly. With no books added, Today SHALL show only the offers of PROD-002.

#### Scenario: The demo program is active with the demo books

- **GIVEN** the demo books are stored
- **WHEN** Today is shown, also after a reload
- **THEN** the demo program's goal and today cards are shown above the book cards

#### Scenario: Own books only

- **GIVEN** an own book is stored and the demo is not
- **WHEN** Today is shown
- **THEN** its units are listed with their done counts, with no goal card, and the Coach is shown only if a Murphy book is stored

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
