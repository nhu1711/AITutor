import { afterEach, describe, expect, it } from "vitest";
import { tensUnitsAssessments, tensUnitsLessons, tensUnitsPractice } from "../features/learning/data/tensUnitsData";
import { lessons } from "../features/learning/data/mockLearningData";
import type { Exercise, ExerciseAnswer } from "../types/learning";
import { completeAssessmentSession, getMastery, getNextPracticeHint, openPracticeExercise, resetLearningStore, saveAssessmentDraft, startAssessmentAttempt, startAssessmentSession, submitPracticeRun } from "./learningStore";

afterEach(resetLearningStore);
function answer(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "PLACE_VALUE") return { type: "PLACE_VALUE", tens: Math.floor(exercise.displayedNumber! / 10), units: exercise.displayedNumber! % 10 };
  if (exercise.type === "SORTING") return { type: "SORTING", categoryByObjectId: exercise.sortingCorrectCategoryByObjectId! };
  if (exercise.type === "MATCHING") return { type: "MATCHING", pairs: exercise.matchingPairs!.map(({ leftId, rightId }) => ({ leftId, rightId })) };
  throw new Error("Loại câu hỏi không hợp lệ");
}
describe("NUM-09 và NUM-10", () => {
  it("cung cấp lesson và các dạng bài trong cùng topic", () => {
    expect(tensUnitsLessons.every((item) => item.topicId === "topic-tens-units")).toBe(true);
    expect(lessons.filter((item) => item.topicId === "topic-tens-units").map((item) => item.skills[0]?.skill.code)).toEqual(["NUM-08", "NUM-09", "NUM-10"]);
    expect(tensUnitsPractice.filter((item) => item.skillId === "skill-num-09")).toHaveLength(8);
    expect(tensUnitsPractice.filter((item) => item.skillId === "skill-num-10")).toHaveLength(8);
  });
  it("chấm đúng cấu hình chục và đơn vị, từ chối dữ liệu không hợp lệ", () => {
    const exercise = tensUnitsPractice.find((item) => item.id === "num10-p1")!;
    const run = openPracticeExercise("student", exercise.id, "lesson-num-10").run!;
    expect(() => submitPracticeRun("student", run.id, { type: "PLACE_VALUE", tens: 10, units: 4 })).toThrow();
    expect(getNextPracticeHint("student", run.id)?.supportLevel).toBe("LOW");
    expect(submitPracticeRun("student", run.id, answer(exercise)).correct).toBe(true);
    expect(getMastery("student", "skill-num-10").level).toBe("NOT_STARTED");
  });
  it.each(tensUnitsAssessments)("lưu và chấm assessment $id", (assessment) => {
    const session = startAssessmentSession("student", assessment.id);
    expect(session.exercises).toHaveLength(5);
    for (const exercise of session.exercises) {
      const attempt = startAssessmentAttempt("student", session.id, exercise.id);
      saveAssessmentDraft("student", attempt.id, answer(exercise));
    }
    const result = completeAssessmentSession("student", session.id);
    expect(result.correctCount).toBe(5);
    expect(result.mastery).toBe("MASTERED");
    const next = startAssessmentSession("student", assessment.id);
    expect(next.questionSetVersion).not.toBe(session.questionSetVersion);
  });
  it("không nhận câu phân loại chưa hoàn thành", () => {
    const run = openPracticeExercise("student", "num09-p1", "lesson-num-09").run!;
    expect(() => submitPracticeRun("student", run.id, { type: "SORTING", categoryByObjectId: {} })).toThrow();
  });
});
