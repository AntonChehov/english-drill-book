# Program delta

## ADDED Requirements

### Requirement: PROG-016 Passed without drills

A Coach topic passed on the lead unit alone before Golitsynsky was added SHALL stay passed when that book is added. This exception to PROG-001 applies only while the lead unit remains done. If the topic has mapped drills, its status SHALL say it passed without drills and Today and Topics SHALL recommend them for consolidation, not require them.

#### Scenario: Golitsynsky is added after one of two units is done

- **GIVEN** one Murphy unit is done and another is not, both with at least two mapped drills
- **WHEN** the learner adds Golitsynsky, reloads, then finishes the second Murphy unit without drills
- **THEN** the first topic stays passed and the second does not pass until two of its mapped drills are done

### Requirement: PROG-017 Murphy and Golitsynsky topics

The Coach SHALL use one topic per unit of each supported fourth-edition Murphy book, with identity and progress separate by edition and unit. The accepted map SHALL include all units; 16 weaker matches SHALL retain their linked exercises and be distinguished from reviewed empty `[]` rows. Only distinct mapped exercises present in the added Golitsynsky ninth-edition pack SHALL count as available supplements under PROG-001; `supplementMin` SHALL be 2.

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
