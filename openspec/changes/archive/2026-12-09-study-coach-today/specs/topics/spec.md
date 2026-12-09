# Topics delta

## MODIFIED Requirements

### Requirement: PROG-008 Topics

Topics SHALL list demo topics grouped by level and Coach topics by selected Murphy book, in study order, with each topic's state (not started, in progress, passed) and done counts. Coach topics SHALL link to available mapped drills in Study; a weaker match SHALL keep its drill links and show a visible, unobtrusive note that the topic may not match the proposed exercises. The learner SHALL be able to set any unpassed topic as focus; a passed topic cannot be chosen. A Coach focus SHALL be kept separately for each Murphy book.

#### Scenario: Grouped by level

- **GIVEN** the demo books are added and exercise 1.1 of the course is done
- **WHEN** the learner opens «Темы»
- **THEN** there is a group A1 with topics 1 and 2 and a group A2 with topics 3 and 4, in that order
- **AND** topic 1 reads «в процессе» with «курс 1 из 3 · практика 0 из 2» and is marked «тема дня», and topic 2 reads «не начата»

#### Scenario: A passed topic

- **GIVEN** topic 1 is passed
- **WHEN** Topics is shown
- **THEN** topic 1 reads «✓ пройдена» and offers no choice as the focus

#### Scenario: Choosing the focus

- **GIVEN** nothing is done
- **WHEN** the learner chooses demo topic 3 in Topics, by pointer or by keyboard
- **THEN** Today is shown with topic 3 as today's topic
- **AND** after a reload Today still shows topic 3

#### Scenario: The choice could not be kept

- **GIVEN** the browser refuses the write
- **WHEN** the learner chooses a topic
- **THEN** Topics stays shown, says beside that topic that the choice could not be kept, and choosing it again after the fault is gone works

#### Scenario: Before the demo is added

- **GIVEN** a clean browser
- **WHEN** the learner opens «Темы»
- **THEN** it says topics come with a program and links to Today, where the demo is offered

#### Scenario: Own books without a program

- **GIVEN** an own book other than Murphy is stored, and neither Murphy nor the demo is installed
- **WHEN** the learner opens «Темы»
- **THEN** it says topics come with a program and offers no demo

#### Scenario: Reached from Today

- **GIVEN** the demo books are added
- **WHEN** the learner chooses «другая тема» on Today's card, or «Темы» in the top bar
- **THEN** Topics is shown in the same window

#### Scenario: Switching books keeps separate focus

- **GIVEN** the learner has chosen an unfinished focus in each of the two Murphy books
- **WHEN** the learner switches the selected book on Today, then switches back
- **THEN** each book's own focus is used when selected, without altering the other book's progress

#### Scenario: Optional practice for a passed topic

- **GIVEN** a Coach topic passed without drills and Golitsynsky was added later
- **WHEN** the learner opens a recommended drill from that topic in Topics
- **THEN** Study opens in the same window at that exact Golitsynsky exercise, without changing the topic's passed status

#### Scenario: A weaker match stays in Topics

- **GIVEN** the selected Murphy book contains a unit with a weaker match
- **WHEN** Topics is shown
- **THEN** the unit appears with lead progress, Golitsynsky drill links, and a visible note «Тема может не совпадать с упражнениями»
