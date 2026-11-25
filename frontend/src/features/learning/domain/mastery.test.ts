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
