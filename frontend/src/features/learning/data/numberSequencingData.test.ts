import { afterEach, expect, it } from "vitest";
import { sequencingAssessment, sequencingLesson, sequencingMaterial, sequencingPractice, sequencingQuestionSets, sequencingHints } from "./numberSequencingData";
import { completeAssessmentSession, getMastery, getNextPracticeHint, getPracticeProgress, openPracticeExercise, resetLearningStore, saveAssessmentDraft, startAssessmentAttempt, startAssessmentSession, submitPracticeRun } from "../../../mocks/learningStore";
import type { Exercise, ExerciseAnswer } from "../../../types/learning";

afterEach(resetLearningStore);

function correctAnswer(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "ORDERING") return { type: "ORDERING", numbers: [...(exercise.orderingNumbers ?? [])].sort((a, b) => exercise.orderDirection === "DESCENDING" ? b - a : a - b) };
  const sequence = exercise.numberSequence ?? [];
  const known = sequence.map((value, index) => ({ value, index })).filter((item): item is { value: number; index: number } => item.value !== null);
  const step = (known[1].value - known[0].value) / (known[1].index - known[0].index);
  return { type: "FILL_BLANK", value: known[0].value + step * (sequence.indexOf(null) - known[0].index) };
}

it("links NUM-04 and its prerequisite to the lesson and material", () => {
  expect(sequencingLesson.topicId).toBe("topic-num10");
  expect(sequencingLesson.skills[0].skill).toMatchObject({ code: "NUM-04", prerequisiteSkillIds: ["skill-num-02"] });
  expect(sequencingMaterial.video.kind).toBe("NONE");
  expect(sequencingPractice).toHaveLength(8);
});

it("grades blank and ordered answers and records the latest practice result", () => {
  for (const exercise of sequencingPractice) {
    const run = openPracticeExercise("student-a", exercise.id, sequencingLesson.id).run;
    if (!run) throw new Error("Missing practice run");
    const result = submitPracticeRun("student-a", run.id, correctAnswer(exercise));
    expect(result.correct).toBe(true);
    expect(getPracticeProgress("student-a", exercise.id)?.latestCorrect).toBe(true);
  }
  expect(getMastery("student-a", "skill-num-04").level).toBe("NOT_STARTED");
});

it("rejects invalid inputs and marks a wrong answer as incorrect", () => {
  const run = openPracticeExercise("student-a", "num04-p01", sequencingLesson.id).run;
  if (!run) throw new Error("Missing practice run");
  expect(() => submitPracticeRun("student-a", run.id, { type: "FILL_BLANK", value: 11 })).toThrow();
  expect(submitPracticeRun("student-a", run.id, { type: "FILL_BLANK", value: 4 }).correct).toBe(false);
  const orderRun = openPracticeExercise("student-a", "num04-p06", sequencingLesson.id).run;
  if (!orderRun) throw new Error("Missing practice run");
  expect(() => submitPracticeRun("student-a", orderRun.id, { type: "ORDERING", numbers: [8] })).toThrow();
  expect(submitPracticeRun("student-a", orderRun.id, { type: "ORDERING", numbers: [5, 6, 7, 8] }).correct).toBe(false);
});

it("gives ordered hints appropriate to ascending and descending work", () => {
  const ascending = sequencingHints(sequencingPractice[0]);
  const descending = sequencingHints(sequencingPractice[5]);
  expect(ascending.map((hint) => hint.supportLevel)).toEqual(["LOW", "MEDIUM", "HIGH", "HIGH"]);
  expect(ascending[0].text).not.toContain("5");
  expect(descending[1].text).toContain("lớn đến bé");
  const run = openPracticeExercise("student-a", "num04-p01", sequencingLesson.id).run;
  if (!run) throw new Error("Missing practice run");
  expect(getNextPracticeHint("student-a", run.id)?.text).toBe(ascending[0].text);
  expect(getNextPracticeHint("student-a", run.id)?.text).toBe(ascending[1].text);
});

it("uses independent question sets and grants mastery for four of five correct", () => {
  const practiceIds = new Set(sequencingPractice.map((exercise) => JSON.stringify({ sequence: exercise.numberSequence, numbers: exercise.orderingNumbers })));
  expect(sequencingQuestionSets).toHaveLength(2);
  for (const set of sequencingQuestionSets) {
    expect(set.exercises).toHaveLength(5);
    for (const exercise of set.exercises) expect(practiceIds.has(JSON.stringify({ sequence: exercise.numberSequence, numbers: exercise.orderingNumbers }))).toBe(false);
  }
  const session = startAssessmentSession("student-a", sequencingAssessment.id);
  expect(startAssessmentSession("student-a", sequencingAssessment.id).id).toBe(session.id);
  session.exercises.forEach((exercise, index) => {
    const attempt = startAssessmentAttempt("student-a", session.id, exercise.id);
    expect(() => getNextPracticeHint("student-a", attempt.id)).toThrow();
    saveAssessmentDraft("student-a", attempt.id, index === 0 ? { type: "FILL_BLANK", value: 0 } : correctAnswer(exercise));
  });
  expect(completeAssessmentSession("student-a", session.id)).toMatchObject({ correctCount: 4, mastery: "MASTERED" });
  expect(getMastery("student-a", "skill-num-04").level).toBe("MASTERED");
  expect(startAssessmentSession("student-a", sequencingAssessment.id).questionSetVersion).toBe(sequencingQuestionSets[1].version);
});
