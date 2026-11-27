import { expect, it } from "vitest";
import type { Attempt } from "../../../types/learning";
import { evaluateAssessmentEvidence } from "./mastery";

function submittedAttempt(
  index: number,
  overrides: Partial<Attempt> = {},
): Attempt {
  return {
    id: `attempt-${index}`,
    studentId: "student-a",
    exerciseId: `exercise-${index}`,
    exerciseVersionId: `exercise-${index}-v1`,
    representationId: index % 2 === 0 ? "stars" : "balls",
    lessonId: "lesson-num-count",
    context: "ASSESSMENT",
    assessmentSessionId: "session-a",
    attemptNumber: 1,
    status: "SUBMITTED",
    startedAt: "2026-01-01T00:00:00.000Z",
    submittedAt: "2026-01-01T00:01:00.000Z",
    durationMs: 60000,
    correct: true,
    hintCount: 0,
    countedEvidence: true,
    ...overrides,
  };
}

it("confirms mastery only from sufficient independent assessment evidence", () => {
  const evaluation = evaluateAssessmentEvidence(
    Array.from({ length: 5 }, (_, index) => submittedAttempt(index)),
  );
  expect(evaluation).toMatchObject({
    correctCount: 5,
    hasCountingEvidence: true,
    hasIndependentEvidence: true,
    hasRepresentationDiversity: true,
    level: "MASTERED",
  });
});

it("does not confirm mastery when the assessment lacks required evidence", () => {
  const evaluation = evaluateAssessmentEvidence(
    Array.from({ length: 5 }, (_, index) =>
      submittedAttempt(index, {
        countedEvidence: index === 0 ? false : true,
      }),
    ),
  );
  expect(evaluation.level).not.toBe("MASTERED");
  expect(evaluation.hasCountingEvidence).toBe(false);
});

it.each(["SPEAK_NUMBER", "WRITE_NUMBER"] as const)("uses eleven-question thresholds for %s", (interactionType) => {
  for (const [correctCount, expected] of [[0, "DEVELOPING"], [7, "DEVELOPING"], [8, "NEARLY_MASTERED"], [9, "NEARLY_MASTERED"], [10, "MASTERED"], [11, "MASTERED"]] as const) {
    const attempts = Array.from({ length: 11 }, (_, index) =>
      submittedAttempt(index, { interactionType, correct: index < correctCount }),
    );
    expect(evaluateAssessmentEvidence(attempts).level).toBe(expected);
  }
});

it("does not confirm recognition mastery for incomplete or assisted assessments", () => {
  for (const interactionType of ["SPEAK_NUMBER", "WRITE_NUMBER"] as const) {
    const evaluation = evaluateAssessmentEvidence(
      Array.from({ length: 5 }, (_, index) =>
        submittedAttempt(index, { interactionType }),
      ),
    );
    expect(evaluation.level).not.toBe("MASTERED");
    const assisted = Array.from({ length: 11 }, (_, index) => submittedAttempt(index, { interactionType, hintCount: index === 0 ? 1 : 0 }));
    expect(evaluateAssessmentEvidence(assisted).level).not.toBe("MASTERED");
  }
});

it("requires 80%, two representations, and independent work for NUM-04", () => {
  const attempts = Array.from({ length: 5 }, (_, index) =>
    submittedAttempt(index, {
      interactionType: index % 2 === 0 ? "FILL_BLANK" : "ORDERING",
      correct: index < 4,
      countedEvidence: false,
    }),
  );
  expect(evaluateAssessmentEvidence(attempts).level).toBe("MASTERED");
  expect(evaluateAssessmentEvidence(attempts.map((attempt) => ({ ...attempt, representationId: "same" }))).level).not.toBe("MASTERED");
  expect(evaluateAssessmentEvidence(attempts.map((attempt, index) => ({ ...attempt, hintCount: index === 0 ? 1 : 0 }))).level).not.toBe("MASTERED");
  expect(evaluateAssessmentEvidence(attempts.map((attempt, index) => ({ ...attempt, correct: index < 3 }))).level).not.toBe("MASTERED");
});
