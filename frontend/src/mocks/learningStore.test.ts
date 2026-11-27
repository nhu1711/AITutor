import { afterEach, describe, expect, it } from "vitest";
import {
  assessment,
  practiceExercises,
  recognitionPracticeExercises,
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
  saveAssessmentDraft,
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
    optionId: `count-${exercise.objects.length}`,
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
  it("grades the selected count while retaining the tapped objects", () => {
    const state = openPracticeExercise("student-a", "exercise-n01-02", "lesson-num-count");
    if (!state.run) throw new Error("Expected a practice run.");
    const answer: ExerciseAnswer = {
      type: "TAP_TO_COUNT",
      objectIds: ["star-1", "star-2", "star-3", "star-4", "star-5"],
      optionId: "count-4",
    };
    expect(submitPracticeRun("student-a", state.run.id, answer).correct).toBe(false);
    const retry = restartPracticeRun("student-a", "exercise-n01-02", "lesson-num-count");
    expect(submitPracticeRun("student-a", retry.id, { ...answer, optionId: "count-5" }).correct).toBe(true);
  });
  it("provides reading and writing practice for every number from zero to ten", () => {
    for (const type of ["SPEAK_NUMBER", "WRITE_NUMBER"] as const) {
      const numbers = recognitionPracticeExercises.filter((exercise) => exercise.type === type).map((exercise) => exercise.displayedNumber).sort((a, b) => (a ?? 0) - (b ?? 0));
      expect(numbers).toEqual(Array.from({ length: 11 }, (_, number) => number));
    }
  });
  it("saves a recognized written digit without granting mastery", () => {
    const state = openPracticeExercise(
      "student-a",
      "exercise-n03-write-5",
      "lesson-num-write",
    );
    if (!state.run) throw new Error("Expected a practice run.");
    const grade = submitPracticeRun("student-a", state.run.id, {
      type: "WRITE_NUMBER",
      recognizedValue: "5",
    });
    expect(grade.correct).toBe(true);
    expect(
      getPracticeProgress("student-a", "exercise-n03-write-5")?.latestCorrect,
    ).toBe(true);
    expect(getMastery("student-a", "skill-num-03").level).toBe("NOT_STARTED");
  });
  it("grades a recognized spoken number through practice progress", () => {
    const state = openPracticeExercise(
      "student-a",
      "exercise-n02-speak-8",
      "lesson-num-read",
    );
    if (!state.run) throw new Error("Expected a practice run.");
    expect(
      submitPracticeRun("student-a", state.run.id, {
        type: "SPEAK_NUMBER",
        transcript: "tám",
      }).correct,
    ).toBe(true);
    expect(
      getPracticeProgress("student-a", "exercise-n02-speak-8"),
    ).toMatchObject({ latestCorrect: true, skillId: "skill-num-02" });
    expect(getMastery("student-a", "skill-num-02").level).toBe("NOT_STARTED");
  });

  it("does not submit a technical speech recognition failure", () => {
    const state = openPracticeExercise(
      "student-a",
      "exercise-n02-speak-8",
      "lesson-num-read",
    );
    if (!state.run) throw new Error("Expected a practice run.");
    const runId = state.run.id;
    expect(() =>
      submitPracticeRun("student-a", runId, {
        type: "SPEAK_NUMBER",
        transcript: "tám hoặc chín",
      }),
    ).toThrow(/chưa nghe rõ/);
    expect(
      getPracticeProgress("student-a", "exercise-n02-speak-8"),
    ).toBeUndefined();
  });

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
  it("permits draft edits and grades only when the full assessment is submitted", () => {
    const session = startAssessmentSession("student-a", assessment.id);
    const attempts = session.exercises.map((exercise) => ({
      exercise,
      attempt: startAssessmentAttempt("student-a", session.id, exercise.id),
    }));
    for (const { exercise, attempt } of attempts) {
      saveAssessmentDraft("student-a", attempt.id, correctAnswer(exercise));
    }
    const first = attempts[0];
    saveAssessmentDraft("student-a", first.attempt.id, { type: "MULTIPLE_CHOICE", optionId: "wrong" });
    expect(first.attempt.status).toBe("IN_PROGRESS");
    expect(first.attempt.correct).toBeUndefined();
    expect(completeAssessmentSession("student-a", session.id).correctCount).toBe(session.totalCount - 1);
    expect(() => saveAssessmentDraft("student-a", first.attempt.id, correctAnswer(first.exercise))).toThrow();
  });
  it.each(["assessment-skill-num-02", "assessment-skill-num-03"])(
    "keeps shuffled non-consecutive numbers stable throughout %s",
    (assessmentId) => {
      const session = startAssessmentSession("student-a", assessmentId);
      const numbers = session.exercises.map((exercise) => exercise.displayedNumber ?? -1);
      expect([...numbers].sort((a, b) => a - b)).toEqual(
        Array.from({ length: 11 }, (_, number) => number),
      );
      expect(numbers.slice(1).every((number, index) => Math.abs(number - numbers[index]) > 1)).toBe(true);
      expect(startAssessmentSession("student-a", assessmentId).exercises.map((exercise) => exercise.id)).toEqual(
        session.exercises.map((exercise) => exercise.id),
      );
    },
  );
  it("requires a recognized handwritten value and awards mastery after a complete perfect assessment", () => {
    const session = startAssessmentSession(
      "student-a",
      "assessment-skill-num-03",
    );
    expect(session.exercises.map((exercise) => exercise.displayedNumber).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      Array.from({ length: 11 }, (_, number) => number),
    );
    for (const exercise of session.exercises) {
      const attempt = startAssessmentAttempt(
        "student-a",
        session.id,
        exercise.id,
      );
      expect(() =>
        submitAssessmentAttempt("student-a", attempt.id, {
          type: "WRITE_NUMBER",
          recognizedValue: "",
        }),
      ).toThrow(/chưa nhìn rõ/);
      submitAssessmentAttempt("student-a", attempt.id, {
        type: "WRITE_NUMBER",
        recognizedValue: String(exercise.displayedNumber),
      });
    }
    expect(completeAssessmentSession("student-a", session.id)).toMatchObject({
      correctCount: 11,
      total: 11,
      mastery: "MASTERED",
    });
    expect(getMastery("student-a", "skill-num-03").level).toBe("MASTERED");
  });
  it("stores recognized speech and awards mastery after a complete perfect assessment", () => {
    const session = startAssessmentSession(
      "student-a",
      "assessment-skill-num-02",
    );
    expect(session.exercises.map((exercise) => exercise.displayedNumber).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      Array.from({ length: 11 }, (_, number) => number),
    );
    for (const exercise of session.exercises) {
      const attempt = startAssessmentAttempt(
        "student-a",
        session.id,
        exercise.id,
      );
      if (exercise.displayedNumber === undefined)
        throw new Error("Missing number.");
      submitAssessmentAttempt("student-a", attempt.id, {
        type: "SPEAK_NUMBER",
        transcript: String(exercise.displayedNumber),
      });
    }
    const result = completeAssessmentSession("student-a", session.id);
    expect(result.correctCount).toBe(11);
    expect(result.total).toBe(11);
    expect(result.mastery).toBe("MASTERED");
    expect(getMastery("student-a", "skill-num-02").level).toBe("MASTERED");
  });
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
