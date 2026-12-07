// The progress log and what is derived from it: pure functions.

export {
  AttemptError,
  MAX_ANSWER_CHARACTERS,
  newAttempt,
  type Attempt,
  type AttemptAction,
  type AttemptInput,
  type OverrideVerdict,
  type KeyCorrection,
} from "./attempt";
export {
  compareAttempts,
  DERIVATION,
  deriveExercise,
  emptyExerciseState,
  type CheckState,
  type ExerciseState,
  type EffectiveCorrection,
  type ItemState,
} from "./derive";

export { deriveCorrectedExercise } from "./corrected";
