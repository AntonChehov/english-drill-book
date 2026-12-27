## MODIFIED Requirements

### Requirement: PROG-002 Share of a level

The share of a level SHALL be the passed topics of that level divided by all topics of that level. A level with no topics SHALL have share 1. For the shared Murphy goal, count fully completed Murphy units instead of passed topics, irrespective of drills. Include both books in the denominator even if absent.

#### Scenario: Half of a level

- **GIVEN** the demo program, two topics at A1
- **WHEN** one of them is passed
- **THEN** the share of A1 is 0.5

#### Scenario: A level without topics

- **GIVEN** a program whose scale has a level no topic is at
- **WHEN** shares are computed
- **THEN** that level's share is 1

### Requirement: PROG-003 Current level

The current level SHALL be the highest level L such that the share of L and of every level below it is at least `levelThreshold`. For Coach, B2 SHALL additionally require every unit of both Murphy books complete. If no level qualifies, the current level SHALL be "below" the lowest level of the scale.

#### Scenario: Below the scale

- **GIVEN** the demo program and no topic passed
- **WHEN** the current level is computed
- **THEN** it is below A1

#### Scenario: A level reached

- **GIVEN** both A1 topics are passed and no A2 topic
- **WHEN** the current level is computed
- **THEN** it is A1

#### Scenario: A gap below stops the climb

- **GIVEN** both A2 topics are passed and one A1 topic of two
- **WHEN** the current level is computed
- **THEN** it is below A1

#### Scenario: All but one Murphy unit

- **GIVEN** all 260 Murphy units except one A1 unit are complete
- **WHEN** the learner completes its last exercise with drills outstanding
- **THEN** the shared level advances from B1+ to B2 without waiting for drills

### Requirement: PROG-017 Murphy and Golitsynsky topics

Coach SHALL track one topic per fourth-edition Murphy unit, separately by book. All 260 units SHALL have a level on the shared A1–B2 scale (English unit 120 at B2) and a drill map entry. The 16 weak matches retain links and differ from reviewed empty rows. Only distinct mapped exercises present in the added ninth-edition Golitsynsky pack SHALL count under PROG-001, with `supplementMin` 2.

#### Scenario: The same unit number in both books

- **GIVEN** both Murphy books are added and their first units refer to the same Golitsynsky drill
- **WHEN** the learner finishes the first unit of one book and completes the shared drill
- **THEN** the drill counts where mapped, but the other book gains no lead-unit completion

#### Scenario: A weaker match has one available drill

- **GIVEN** a Murphy unit with a weaker match to one available Golitsynsky exercise
- **WHEN** every lead exercise and that drill are done, including when the drill is manually credited
- **THEN** the topic passes with the match still flagged as possibly unrelated

#### Scenario: A weaker match has two available drills

- **GIVEN** a Murphy unit with a weaker match to two available Golitsynsky exercises
- **WHEN** every lead exercise and only one of the drills are done
- **THEN** the topic stays in progress until the other drill is done or manually credited

#### Scenario: A reviewed row has no suitable drills

- **GIVEN** a Murphy unit whose reviewed map row is `[]`
- **WHEN** every lead exercise of that unit is done
- **THEN** the topic passes without drills and is not marked as a weaker match

#### Scenario: Passing a topic before adding drills

- **GIVEN** a topic passed without the optional drill book
- **WHEN** the learner adds Golitsynsky
- **THEN** that topic still counts toward its level even if its recommended drills are not done
