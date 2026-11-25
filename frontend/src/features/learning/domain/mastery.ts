import type { Attempt, MasteryLevel } from "../../../types/learning";

export type MasteryEvaluation = {
  level: MasteryLevel;
  correctCount: number;
  hasCountingEvidence: boolean;
  hasIndependentEvidence: boolean;
  hasRepresentationDiversity: boolean;
  recommendation: string;
};

function submitted(attempts: Attempt[]) {
  return attempts.filter((attempt) => attempt.status === "SUBMITTED");
}

export function evaluateAssessmentEvidence(
  attempts: Attempt[],
): MasteryEvaluation {
  const evidence = submitted(attempts);
  const correctCount = evidence.filter((attempt) => attempt.correct).length;
  const hasCountingEvidence = evidence.every(
    (attempt) => attempt.countedEvidence === true,
  );
  const hasIndependentEvidence = evidence.every(
    (attempt) => attempt.hintCount === 0,
  );
  const hasRepresentationDiversity =
    new Set(evidence.map((attempt) => attempt.representationId)).size >= 2;
  const mastered =
    evidence.length >= 5 &&
    correctCount >= 4 &&
    hasCountingEvidence &&
    hasIndependentEvidence &&
    hasRepresentationDiversity;

  return {
    level: mastered
      ? "MASTERED"
      : correctCount >= 3
        ? "NEARLY_MASTERED"
        : "DEVELOPING",
    correctCount,
    hasCountingEvidence,
    hasIndependentEvidence,
    hasRepresentationDiversity,
    recommendation: mastered
      ? "Em đã làm chủ kỹ năng đếm trong phạm vi 10!"
      : correctCount >= 3
        ? "Em gần đạt rồi. Hãy luyện thêm rồi kiểm tra lại nhé."
        : "Hãy luyện thêm các cách đếm khác nhau trước khi kiểm tra lại nhé.",
  };
}
