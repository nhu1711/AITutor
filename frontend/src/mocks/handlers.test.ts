import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { recognitionAssessments } from "../features/learning/data/mockLearningData";
import { handlers } from "./handlers";
import { resetLearningStore, startAssessmentAttempt, startAssessmentSession } from "./learningStore";

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetLearningStore();
});
afterAll(() => server.close());

it("acknowledges an assessment answer without exposing correctness", async () => {
  const assessment = recognitionAssessments.find((item) => item.lessonId === "lesson-num-read")!;
  const session = startAssessmentSession("student-a", assessment.id);
  const exercise = session.exercises[0];
  const attempt = startAssessmentAttempt("student-a", session.id, exercise.id);
  const response = await fetch(`http://localhost/api/v1/learning/assessment-attempts/${attempt.id}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-mock-student-id": "student-a" },
    body: JSON.stringify({ type: "SPEAK_NUMBER", transcript: String(exercise.displayedNumber) }),
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ saved: true });
  const reopened = await fetch(`http://localhost/api/v1/learning/assessment-sessions/${session.id}/exercises/${exercise.id}/attempts`, {
    method: "POST",
    headers: { "x-mock-student-id": "student-a" },
  });
  expect(await reopened.json()).toEqual({
    id: attempt.id,
    exerciseId: exercise.id,
    status: "IN_PROGRESS",
    answer: { type: "SPEAK_NUMBER", transcript: String(exercise.displayedNumber) },
  });
});

it("keeps practice exercises isolated to their lesson", async () => {
  for (const [lessonId, skillId, count] of [["lesson-num-count", "skill-num-01", 7], ["lesson-num-09", "skill-num-09", 8], ["lesson-num-10", "skill-num-10", 8]] as const) {
    const response = await fetch(`http://localhost/api/v1/learning/lessons/${lessonId}/exercises`);
    const exercises = await response.json() as Array<{ skillId: string }>;
    expect(exercises).toHaveLength(count);
    expect(exercises.every((exercise) => exercise.skillId === skillId)).toBe(true);
  }
});

it("exposes each OPS lesson with its own exercise set", async () => {
  for (let number = 1; number <= 9; number += 1) {
    const id = String(number).padStart(2, "0");
    const response = await fetch(`http://localhost/api/v1/learning/lessons/lesson-ops-${id}/exercises`);
    expect(response.status).toBe(200);
    const exercises = await response.json() as Array<{ skillId: string }>;
    expect(exercises).toHaveLength(4);
    expect(exercises.every((item) => item.skillId === `skill-ops-${id}`)).toBe(true);
  }
});
