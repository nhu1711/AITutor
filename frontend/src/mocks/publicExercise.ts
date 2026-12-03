import type { Exercise, ExerciseAnswer } from "../types/learning";

// These IDs are presentation identifiers, not security tokens. Mock keys remain
// in browser code and must never be treated as production grading secrets.
function opaque(exerciseId: string, side: string, id: string): string {
  let hash = 2166136261;
  for (const char of `${exerciseId}:${side}:${id}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return `${side}-${(hash >>> 0).toString(36)}`;
}
export function publicExercise(exercise: Exercise): Exercise {
  const { matchingPairs, sortingCorrectCategoryByObjectId: _privateSorting, ...visible } = exercise;
  void _privateSorting;
  if (!matchingPairs) return visible;
  const matchingLeftCards = matchingPairs.map((pair) => {
    const value = /^ten-units-(\d+)$/.exec(pair.leftId);
    const number = value ? Number(value[1]) : undefined;
    return { id: opaque(exercise.id, "left", pair.leftId), label: pair.leftLabel,
      ...(number === undefined ? {} : { visualCount: { tens: Math.floor(number / 10), units: number % 10 } }) };
  }).sort((a, b) => a.id.localeCompare(b.id));
  const matchingRightCards = matchingPairs.map((pair) => ({ id: opaque(exercise.id, "right", pair.rightId), label: pair.rightLabel }))
    .sort((a, b) => a.id.localeCompare(b.id));
  return { ...visible, matchingLeftCards, matchingRightCards };
}
export function privateMockAnswer(exercise: Exercise, answer: ExerciseAnswer): ExerciseAnswer {
  if (answer.type !== "MATCHING") return answer;
  const definitions = exercise.matchingPairs ?? [];
  return { type: "MATCHING", pairs: answer.pairs.map(({ leftId, rightId }) => ({
    leftId: definitions.find((p) => opaque(exercise.id, "left", p.leftId) === leftId)?.leftId ?? leftId,
    rightId: definitions.find((p) => opaque(exercise.id, "right", p.rightId) === rightId)?.rightId ?? rightId,
  })) };
}
