// The logic of Study: pure functions over a pack's exercise, its derived state, the answers in its
// fields and its attempts.

export {
  checkAttempt,
  checkTextAttempt,
  latestCheck,
  markDoneAttempt,
  overriddenOf,
  overrideAttempt,
  revealAttempt,
  TEXT,
  type AttemptContext,
} from "./attempts";
export { gradeExercise, prepareKeys, type Answers, type Grading, type Keys } from "./grade";
export { instantOf, millisecondsOf, notEarlierThan } from "./time";
export { continueAt, isFinished, progressOf, type Progress } from "./progress";
export { theoryParagraphs, type TheoryParagraph, type TheoryRun } from "./theory";
export {
  hasCurrentTextResult,
  initialAnswers,
  judgedAnswers,
  viewOfExercise,
  type ExerciseStatus,
  type ExerciseView,
  type FreeView,
  type ItemsView,
  type RowChange,
  type RowView,
} from "./view";
