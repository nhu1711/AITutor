import { afterEach, describe, expect, it } from "vitest";
import { operationsAssessments, operationsLessons, operationsPractice } from "../features/learning/data/operationsData";
import type { Exercise, ExerciseAnswer } from "../types/learning";
import { completeAssessmentSession, getMastery, getNextPracticeHint, getPracticeProgress, openPracticeExercise, resetLearningStore, saveAssessmentDraft, startAssessmentAttempt, startAssessmentSession, submitPracticeRun } from "./learningStore";

afterEach(resetLearningStore);
function answer(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "MATCHING") return { type: "MATCHING", pairs: exercise.matchingPairs!.map(({ leftId, rightId }) => ({ leftId, rightId })) };
  const data = exercise.operations!;
  const result = data.operator === "+" ? data.left + data.right : data.left - data.right;
  const correctOption = exercise.skillId === "skill-ops-03" || exercise.skillId === "skill-ops-04" ? "correct" : `result-${result}`;
  return { type: "OPS_ACTIVITY", selectedIds: ["ADD_OBJECTS", "REMOVE_OBJECTS", "GROUP_SPLIT"].includes(data.mode) ? Array.from({ length: data.right }, (_, index) => `item-${index + 1}`) : [], cells: data.mode === "TEN_FRAME" ? [...Array<"A">(data.left).fill("A"), ...Array<"B">(data.right).fill("B"), ...Array<null>(10 - result).fill(null)] : Array(10).fill(null), position: data.mode === "NUMBER_LINE" ? result : data.left, jumps: data.mode === "NUMBER_LINE" ? data.right : 0, value: data.mode === "CHOICE" ? exercise.options!.findIndex((item) => item.id === correctOption) : result };
}
describe("OPS-01 đến OPS-09", () => {
  it("có lesson, tiên quyết, bài luyện tập và đủ dạng tương tác", () => {
    expect(operationsLessons).toHaveLength(9);
    for (const lesson of operationsLessons) expect(operationsPractice.filter((item) => item.skillId === lesson.skills[0].skill.id)).toHaveLength(4);
    expect(operationsPractice.filter((item) => item.skillId === "skill-ops-03").map((item) => item.type)).toContain("MATCHING");
    expect(operationsPractice.some((item) => item.operations?.mode === "TEN_FRAME")).toBe(true);
    expect(operationsPractice.some((item) => item.operations?.mode === "NUMBER_LINE")).toBe(true);
  });
  it("chấm trạng thái cuối và chỉ lưu một kết quả Practice", () => {
    const exercise = operationsPractice[0];
    const run = openPracticeExercise("student", exercise.id, "lesson-ops-01").run!;
    expect(getNextPracticeHint("student", run.id)?.supportLevel).toBe("LOW");
    const correct = answer(exercise);
    expect(submitPracticeRun("student", run.id, correct).correct).toBe(true);
    expect(getPracticeProgress("student", exercise.id)?.totalTries).toBe(1);
    expect(getMastery("student", exercise.skillId).level).toBe("NOT_STARTED");
  });
  it("có thể hoàn thành từng câu Practice bằng đáp án đúng", () => {
    for (const exercise of operationsPractice) {
      const run = openPracticeExercise("student", exercise.id, `lesson-ops-${exercise.skillId.slice(-2)}`).run!;
      expect(submitPracticeRun("student", run.id, answer(exercise)).correct, exercise.id).toBe(true);
    }
  });
  it.each(operationsAssessments)("lưu và chấm Assessment $id", (assessment) => {
    const session = startAssessmentSession("student", assessment.id);
    expect(session.exercises).toHaveLength(5);
    for (const exercise of session.exercises) {
      const attempt = startAssessmentAttempt("student", session.id, exercise.id);
      expect(() => getNextPracticeHint("student", attempt.id)).toThrow();
      saveAssessmentDraft("student", attempt.id, answer(exercise));
    }
    const result = completeAssessmentSession("student", session.id);
    expect(result.correctCount).toBe(5);
    expect(result.mastery).toBe("MASTERED");
    expect(startAssessmentSession("student", assessment.id).questionSetVersion).not.toBe(session.questionSetVersion);
  });
  it("không chấm đúng khi chỉ nhập kết quả mà chưa chuyển đồ vật", () => {
    const exercise = operationsPractice[0];
    const run = openPracticeExercise("student", exercise.id, "lesson-ops-01").run!;
    const a = answer(exercise);
    if (a.type !== "OPS_ACTIVITY") throw new Error("Sai dạng bài");
    expect(submitPracticeRun("student", run.id, { ...a, selectedIds: [] }).correct).toBe(false);
  });
  it("giữ snapshot cấu hình câu hỏi trong Assessment", () => {
    const session = startAssessmentSession("student", "assessment-skill-ops-01");
    const exercise = session.exercises[0];
    expect(Object.isFrozen(exercise.operations)).toBe(true);
    expect(startAssessmentSession("student", session.assessmentId).exercises[0].operations).toEqual(exercise.operations);
  });
});
