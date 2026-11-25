import { afterEach, describe, expect, it } from "vitest";
import {
  assessment,
  practiceExercises,
} from "../features/learning/data/mockLearningData";
import type { Exercise, ExerciseAnswer } from "../types/learning";
import {
  completeAssessmentSession,
  getExerciseChatContext,
  getMastery,
  getNextPracticeHint,
  getPracticeHints,
  getPracticeProgress,
  getPracticeSummary,
  getStudentStoreForTest,
  openPracticeExercise,
  resetLearningStore,
  restartPracticeRun,
  startAssessmentAttempt,
  startAssessmentSession,
  submitAssessmentAttempt,
  submitPracticeRun,
} from "./learningStore";

function correctAnswer(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "MULTIPLE_CHOICE") {
    const option = exercise.options?.find(
      (item) => item.label === String(exercise.objects.length),
    );
    if (!option) throw new Error("Missing multiple-choice option.");
    return { type: "MULTIPLE_CHOICE", optionId: option.id };
  }
  if (exercise.type === "DRAG_DROP") {
    return {
      type: "DRAG_DROP",
      itemIds: exercise.objects
        .slice(0, exercise.targetCount ?? exercise.objects.length)
        .map((item) => item.id),
    };
  }
  return {
    type: "TAP_TO_COUNT",
    objectIds: exercise.objects.map((item) => item.id),
  };
}

function openRun(studentId = "student-a") {
  const state = openPracticeExercise(
    studentId,
    "exercise-n01-01",
    "lesson-num-count",
  );
  if (!state.run) throw new Error("Expected an active practice run.");
  return state.run;
}

afterEach(resetLearningStore);

describe("practice progress", () => {
  it("keeps one current progress record, counts valid submits once, and does not create assessment attempts", () => {
    const first = openRun();
    const result = submitPracticeRun("student-a", first.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "three",
    });
    expect(
      submitPracticeRun("student-a", first.id, {
        type: "MULTIPLE_CHOICE",
        optionId: "one",
      }),
    ).toEqual(result);

    const completed = openPracticeExercise(
      "student-a",
      "exercise-n01-01",
      "lesson-num-count",
    );
    expect(completed.run).toBeUndefined();
    expect(completed.progress).toMatchObject({
      latestCorrect: true,
      totalTries: 1,
      lastHintCount: 0,
    });

    const retry = restartPracticeRun(
      "student-a",
      "exercise-n01-01",
      "lesson-num-count",
    );
    submitPracticeRun("student-a", retry.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "one",
    });
    expect(getPracticeProgress("student-a", "exercise-n01-01")).toMatchObject({
      latestCorrect: false,
      totalTries: 2,
    });
    expect(getStudentStoreForTest("student-a").attempts).toEqual([]);
    expect(
      Object.keys(getStudentStoreForTest("student-a").practiceRunsByExerciseId),
    ).toEqual(["exercise-n01-01"]);
  });

  it("keeps hints only on the active practice run and records the latest hint count", () => {
    const first = openRun();
    expect(getNextPracticeHint("student-a", first.id)?.sequenceNumber).toBe(1);
    expect(getNextPracticeHint("student-a", first.id)?.sequenceNumber).toBe(2);
    submitPracticeRun("student-a", first.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "three",
    });
    expect(
      getPracticeProgress("student-a", "exercise-n01-01")?.lastHintCount,
    ).toBe(2);

    const retry = restartPracticeRun(
      "student-a",
      "exercise-n01-01",
      "lesson-num-count",
    );
    expect(getPracticeHints("student-a", retry.id)).toEqual([]);
    expect(getNextPracticeHint("student-a", retry.id)?.sequenceNumber).toBe(1);
  });

  it("keeps practice progress and summaries isolated by student", () => {
    const studentARun = openRun("student-a");
    submitPracticeRun("student-a", studentARun.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "three",
    });
    expect(getPracticeProgress("student-b", "exercise-n01-01")).toBeUndefined();
    expect(getPracticeSummary("student-b", "lesson-num-count")).toMatchObject({
      practicedExerciseCount: 0,
      totalTries: 0,
    });
  });

  it("does not create learning records for a non-student mock identity", () => {
    expect(() =>
      openPracticeExercise(
        "__not-a-student__",
        "exercise-n01-01",
        "lesson-num-count",
      ),
    ).toThrow(/Chỉ học sinh/);
  });

  it("returns safe exercise chat context without an answer key", () => {
    const context = getExerciseChatContext("student-a", "exercise-n01-01");
    expect(context).toMatchObject({
      exerciseId: "exercise-n01-01",
      exerciseVersionId: "exercise-n01-01-v1",
      skillId: "skill-num-01",
      currentHintStep: 0,
    });
    expect(context).not.toHaveProperty("answerKey");
    expect(context).not.toHaveProperty("correctAnswer");
  });
});

describe("assessment evidence", () => {
  it("reuses the one active session and retains assessment attempts when practice changes", () => {
    const first = startAssessmentSession("student-a", assessment.id);
    const same = startAssessmentSession("student-a", assessment.id);
    expect(same.id).toBe(first.id);
    expect(getStudentStoreForTest("student-a").assessmentSessions).toHaveLength(
      1,
    );

    const assessmentAttempt = startAssessmentAttempt(
      "student-a",
      first.id,
      first.exercises[0].id,
    );
    submitAssessmentAttempt(
      "student-a",
      assessmentAttempt.id,
      correctAnswer(first.exercises[0]),
    );
    const practiceRun = openRun();
    submitPracticeRun("student-a", practiceRun.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "three",
    });

    expect(getStudentStoreForTest("student-a").attempts).toHaveLength(1);
    expect(
      startAssessmentSession("student-a", assessment.id).submittedExerciseIds,
    ).toEqual([first.exercises[0].id]);
  });

  it("keeps assessment history as the only source able to confirm mastery", () => {
    const practiceRun = openRun();
    submitPracticeRun("student-a", practiceRun.id, {
      type: "MULTIPLE_CHOICE",
      optionId: "three",
    });
    expect(getMastery("student-a", "skill-num-01").level).toBe("NOT_STARTED");

    const session = startAssessmentSession("student-a", assessment.id);
    for (const exercise of session.exercises) {
      const attempt = startAssessmentAttempt(
        "student-a",
        session.id,
        exercise.id,
      );
      submitAssessmentAttempt("student-a", attempt.id, correctAnswer(exercise));
    }
    expect(completeAssessmentSession("student-a", session.id)).toMatchObject({
      mastery: "MASTERED",
    });
    expect(Object.isFrozen(session.exercises[0])).toBe(true);
    expect(() =>
      startAssessmentAttempt("student-a", session.id, session.exercises[0].id),
    ).toThrow(/không còn khả dụng/);
  });

  it("does not allow assessment hints or changes after completion", () => {
    const session = startAssessmentSession("student-a", assessment.id);
    const firstAttempt = startAssessmentAttempt(
      "student-a",
      session.id,
      session.exercises[0].id,
    );
    expect(() => getNextPracticeHint("student-a", firstAttempt.id)).toThrow(
      /Gợi ý không khả dụng/,
    );
    expect(() => completeAssessmentSession("student-a", session.id)).toThrow(
      /tất cả câu hỏi/,
    );
  });
});

it("continues grading drag practice by target quantity", () => {
  const exercise = practiceExercises.find(
    (item) => item.id === "exercise-n01-03",
  );
  if (!exercise) throw new Error("Missing drag practice exercise.");
  const state = openPracticeExercise(
    "student-a",
    exercise.id,
    "lesson-num-count",
  );
  if (!state.run) throw new Error("Expected a run.");
  expect(
    submitPracticeRun("student-a", state.run.id, {
      type: "DRAG_DROP",
      itemIds: exercise.objects.slice(2, 6).map((item) => item.id),
    }).correct,
  ).toBe(true);
});
