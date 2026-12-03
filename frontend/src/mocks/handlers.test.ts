import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { recognitionAssessments } from "../features/learning/data/mockLearningData";
import { handlers } from "./handlers";
import { openPracticeExercise, resetLearningStore, startAssessmentAttempt, startAssessmentSession, submitPracticeRun } from "./learningStore";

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

it("does not return matching or sorting grading mappings in mock exercise responses", async () => {
  for (const lessonId of ["lesson-num-07", "lesson-num-08", "lesson-num-09"]) {
    const response = await fetch(`http://localhost/api/v1/learning/lessons/${lessonId}/exercises`);
    const text = await response.text();
    expect(text).not.toContain("matchingPairs");
    expect(text).not.toContain("sortingCorrectCategoryByObjectId");
  }
});

it("reports completed practice only for the requesting student and lesson", async () => {
  const opened = openPracticeExercise("student-a", "exercise-n01-01", "lesson-num-count");
  if (!opened.run) throw new Error("Missing practice run");
  submitPracticeRun("student-a", opened.run.id, { type: "MULTIPLE_CHOICE", optionId: "count-2" });
  const get = (student: string, lesson: string) => fetch(`http://localhost/api/v1/learning/lessons/${lesson}/completed-practice`, { headers: { "x-mock-student-id": student } }).then((response) => response.json());
  expect(await get("student-a", "lesson-num-count")).toEqual({ exerciseIds: ["exercise-n01-01"] });
  expect(await get("student-b", "lesson-num-count")).toEqual({ exerciseIds: [] });
  expect(await get("student-a", "lesson-num-read")).toEqual({ exerciseIds: [] });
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
