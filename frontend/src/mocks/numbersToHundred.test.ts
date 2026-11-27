import { afterEach, describe, expect, it } from "vitest";
import { hundredAssessments, hundredLessons, hundredPractice, numberWords } from "../features/learning/data/numbersToHundred";
import { completeAssessmentSession, getMastery, openPracticeExercise, resetLearningStore, saveAssessmentDraft, startAssessmentAttempt, startAssessmentSession, submitPracticeRun } from "./learningStore";
import type { Exercise, ExerciseAnswer } from "../types/learning";

afterEach(resetLearningStore);
function correct(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "PLACE_VALUE") return { type: "PLACE_VALUE", tens: Math.floor(exercise.displayedNumber! / 10), units: exercise.displayedNumber! % 10 };
  if (exercise.type === "FILL_BLANK") return { type: "FILL_BLANK", value: exercise.displayedNumber! };
  if (exercise.type === "WRITE_NUMBER") return { type: "WRITE_NUMBER", recognizedValue: String(exercise.displayedNumber) };
  if (exercise.type === "MATCHING") return { type: "MATCHING", pairs: exercise.matchingPairs!.map(({ leftId, rightId }) => ({ leftId, rightId })) };
  if (exercise.type === "ORDERING") return { type: "ORDERING", numbers: [...exercise.orderingNumbers!].sort((a, b) => exercise.orderDirection === "DESCENDING" ? b - a : a - b) };
  if (exercise.type === "MULTIPLE_CHOICE") { const optionId = exercise.comparisonNumbers ? (exercise.comparisonNumbers[0] < exercise.comparisonNumbers[1] ? "<" : exercise.comparisonNumbers[0] > exercise.comparisonNumbers[1] ? ">" : "=") : `number-${exercise.listeningNumber}`; return { type: "MULTIPLE_CHOICE", optionId }; }
  throw new Error("Không hỗ trợ dạng bài");
}
describe("NUM-11 đến NUM-16", () => {
  it("xếp NUM-14 vào phạm vi 10 và tách đúng tám câu cho từng skill", () => {
    expect(hundredLessons.find((lesson) => lesson.id === "lesson-num-14")?.topicId).toBe("topic-num10");
    for (const number of [11, 12, 13, 14, 15, 16]) expect(hundredPractice.filter((item) => item.skillId === `skill-num-${number}`)).toHaveLength(8);
  });
  it("đọc đúng các trường hợp đặc biệt", () => { expect(numberWords(15)).toBe("mười lăm"); expect(numberWords(21)).toBe("hai mươi mốt"); expect(numberWords(24)).toBe("hai mươi tư"); expect(numberWords(100)).toBe("một trăm"); });
  it.each(hundredAssessments)("lưu và chấm assessment $id", (assessment) => {
    const session = startAssessmentSession("student", assessment.id);
    for (const exercise of session.exercises) { const attempt = startAssessmentAttempt("student", session.id, exercise.id); saveAssessmentDraft("student", attempt.id, correct(exercise)); }
    const result = completeAssessmentSession("student", session.id);
    expect(result.correctCount).toBe(5);
    if (["lesson-num-12", "lesson-num-13"].includes(assessment.lessonId)) expect(result.mastery).not.toBe("MASTERED");
    expect(startAssessmentSession("student", assessment.id).questionSetVersion).not.toBe(session.questionSetVersion);
  });
  it("chấm dấu so sánh và không xác nhận mastery từ Practice", () => {
    const exercise = hundredPractice.find((item) => item.skillId === "skill-num-14")!;
    const run = openPracticeExercise("student", exercise.id, "lesson-num-14").run!;
    expect(submitPracticeRun("student", run.id, { type: "MULTIPLE_CHOICE", optionId: ">" }).correct).toBe(false);
    expect(getMastery("student", "skill-num-14").level).toBe("NOT_STARTED");
  });
  it("chấm chữ viết tay 100 và từ chối nhận diện thiếu chữ số", () => {
    const run = openPracticeExercise("student", "num13-p3", "lesson-num-13").run!;
    expect(() => submitPracticeRun("student", run.id, { type: "WRITE_NUMBER", recognizedValue: "10" })).toThrow();
    expect(submitPracticeRun("student", run.id, { type: "WRITE_NUMBER", recognizedValue: "100" }).correct).toBe(true);
  });
});
