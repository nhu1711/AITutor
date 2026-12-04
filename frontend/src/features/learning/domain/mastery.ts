import type { Attempt, MasteryLevel } from "../../../types/learning";

const MASTERY_LABELS: Record<string, string> = {
  MASTERED: "Đã thành thạo",
  NEARLY_MASTERED: "Gần thành thạo",
  DEVELOPING: "Đang phát triển",
  NOT_STARTED: "Chưa đủ dữ liệu",
};

export function formatMasteryLabel(level: string | undefined) {
  if (!level) return "Chưa đủ dữ liệu";
  const label = MASTERY_LABELS[level] ?? "Chưa đủ dữ liệu";
  return level === "NOT_STARTED" ? label : `${label} (thử nghiệm)`;
}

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
  skillId?: string,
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
  if (skillId?.startsWith("skill-ops-")) {
    const mastered = evidence.length >= 5 && evidence.length === attempts.length && correctCount / evidence.length >= 0.8 && hasIndependentEvidence && hasRepresentationDiversity;
    return { level: mastered ? "MASTERED" : correctCount >= 3 ? "NEARLY_MASTERED" : "DEVELOPING", correctCount, hasCountingEvidence, hasIndependentEvidence, hasRepresentationDiversity, recommendation: mastered ? "Em đã hoàn thành tốt bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé." };
  }
  if (skillId === "skill-num-09" || skillId === "skill-num-10") {
    const mastered = evidence.length >= 5 && evidence.length === attempts.length && correctCount / evidence.length >= 0.8 && hasIndependentEvidence && hasRepresentationDiversity;
    return { level: mastered ? "MASTERED" : correctCount >= 3 ? "NEARLY_MASTERED" : "DEVELOPING", correctCount, hasCountingEvidence, hasIndependentEvidence, hasRepresentationDiversity, recommendation: mastered ? "Em đã hoàn thành tốt bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé." };
  }
  if (skillId && ["skill-num-11", "skill-num-12", "skill-num-13", "skill-num-14", "skill-num-15", "skill-num-16"].includes(skillId)) {
    const accuracy = evidence.length ? correctCount / evidence.length : 0;
    const meetsBaseline = evidence.length >= 5 && evidence.length === attempts.length && accuracy >= 0.8 && hasIndependentEvidence && hasRepresentationDiversity;
    const recognitionOnly = skillId === "skill-num-12" || skillId === "skill-num-13";
    return { level: meetsBaseline && !recognitionOnly ? "MASTERED" : correctCount >= 3 ? "NEARLY_MASTERED" : "DEVELOPING", correctCount, hasCountingEvidence, hasIndependentEvidence, hasRepresentationDiversity, recommendation: recognitionOnly ? "Kết quả thể hiện nhận biết ký hiệu; đọc thành tiếng hoặc viết tay cần kiểm tra riêng." : meetsBaseline ? "Em đã hoàn thành tốt bài kiểm tra!" : "Em hãy luyện thêm rồi thử lại nhé." };
  }
  const hasRecognitionEvidence = evidence.some(
    (attempt) =>
      attempt.interactionType === "SPEAK_NUMBER" ||
      attempt.interactionType === "WRITE_NUMBER",
  );
  const isCompleteRecognitionAssessment =
    evidence.length === 11 &&
    attempts.length === 11 &&
    evidence.every((attempt) =>
      attempt.interactionType === evidence[0]?.interactionType &&
      (attempt.interactionType === "SPEAK_NUMBER" || attempt.interactionType === "WRITE_NUMBER"),
    );
  const recognitionMastered =
    isCompleteRecognitionAssessment && correctCount >= 10 && hasIndependentEvidence;
  const isSequencingAssessment = evidence.length > 0 && evidence.every(
    (attempt) => attempt.interactionType === "FILL_BLANK" || attempt.interactionType === "ORDERING",
  );
  const sequencingMastered = isSequencingAssessment && evidence.length >= 5 &&
    evidence.length === attempts.length && correctCount / evidence.length >= 0.8 &&
    hasIndependentEvidence && hasRepresentationDiversity;
  const nearlyMastered = hasRecognitionEvidence
    ? isCompleteRecognitionAssessment && correctCount >= 8
    : correctCount >= 3;
  const mastered =
    recognitionMastered || sequencingMastered || (!isSequencingAssessment && evidence.length >= 5 &&
    correctCount >= 4 &&
    !hasRecognitionEvidence &&
    hasCountingEvidence &&
    hasIndependentEvidence &&
    hasRepresentationDiversity);

  return {
    level: mastered
      ? "MASTERED"
      : nearlyMastered
        ? "NEARLY_MASTERED"
        : "DEVELOPING",
    correctCount,
    hasCountingEvidence,
    hasIndependentEvidence,
    hasRepresentationDiversity,
    recommendation: mastered
      ? hasRecognitionEvidence
        ? "Em đã hoàn thành kỹ năng này rất tốt!"
        : isSequencingAssessment
          ? "Em đã sắp thứ tự các số rất tốt!"
        : "Em đã làm chủ kỹ năng đếm trong phạm vi 10!"
      : nearlyMastered
        ? "Em gần đạt rồi. Hãy luyện thêm rồi kiểm tra lại nhé."
        : hasRecognitionEvidence
          ? "Em hãy tiếp tục luyện tập kỹ năng này nhé."
          : "Hãy luyện thêm các cách đếm khác nhau trước khi kiểm tra lại nhé.",
  };
}
