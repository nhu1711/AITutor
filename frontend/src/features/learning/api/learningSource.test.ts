import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError, api } from "../../../api/client";
import { boundSource, lessonSource, rememberSource, skillSource } from "./learningSource";
import { learningApi } from "./learningApi";
beforeEach(() => { vi.stubEnv("VITE_API_MODE", "real"); sessionStorage.clear(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("routes NUM-01–16 and OPS-01–09 to the real backend", () => {
  expect(lessonSource("lesson-num-count")).toBe("real");
  expect(skillSource("skill-num-01")).toBe("real");
  expect(lessonSource("lesson-num-read")).toBe("real");
  expect(skillSource("skill-num-02")).toBe("real");
  expect(lessonSource("lesson-num-write")).toBe("real");
  expect(skillSource("skill-num-03")).toBe("real");
  expect(lessonSource("lesson-num-order")).toBe("real");
  for (let i = 4; i <= 16; i++) expect(skillSource(`skill-num-${String(i).padStart(2, "0")}`)).toBe("real");
  for (let i = 5; i <= 16; i++) expect(lessonSource(`lesson-num-${String(i).padStart(2, "0")}`)).toBe("real");
  for (let i = 1; i <= 9; i++) {
    expect(lessonSource(`lesson-ops-${String(i).padStart(2, "0")}`)).toBe("real");
    expect(skillSource(`skill-ops-${String(i).padStart(2, "0")}`)).toBe("real");
  }
  expect(skillSource("skill-unknown")).toBe("mock");
});
it("persists source and rejects ambiguous IDs", () => {
  rememberSource("session", "collision-test", "real");
  expect(boundSource("session", "collision-test")).toBe("real");
  expect(sessionStorage.getItem("catemy-learning-source-v4:session:collision-test")).toBe("real");
  expect(() => rememberSource("session", "collision-test", "mock")).toThrow();
  expect(() => boundSource("session", "unknown")).toThrow();
});
it("ignores old mock bindings when a skill becomes database-backed", () => {
  sessionStorage.setItem("catemy-learning-source-v3:exercise:ops01-p1", "mock");
  rememberSource("exercise", "ops01-p1", "real");
  expect(boundSource("exercise", "ops01-p1")).toBe("real");
});
it("restores a session binding after reloading the source module", async () => {
  rememberSource("session", "reload-test", "real");
  vi.resetModules();
  const reloaded = await import("./learningSource");
  expect(reloaded.boundSource("session", "reload-test")).toBe("real");
});
it("never falls back to mock after a real API error", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 403 })); vi.stubGlobal("fetch", fetchMock);
  await expect(learningApi.getLesson("lesson-num-count")).rejects.toMatchObject({ status: 403 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0][0])).toContain("realLearning=1");
});
it("keeps practice, hints and submissions on the selected source", async () => {
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response('{"run":{"id":"source-test-run"}}', { status: 200 })).mockResolvedValueOnce(new Response('[]', { status: 200 })).mockResolvedValueOnce(new Response('{"correct":true}', { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await learningApi.openPracticeExercise("exercise-test", "lesson-unknown");
  await learningApi.getPracticeHints("source-test-run");
  await learningApi.submitPracticeRun("source-test-run", { type: "MULTIPLE_CHOICE", optionId: "a" });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  for (const call of fetchMock.mock.calls) expect((call[1] as RequestInit).headers).toHaveProperty("x-mock-student-id");
  for (const call of fetchMock.mock.calls) expect(String(call[0])).toContain("/__catemy_mock__/api/v1/");
});
it("keeps assessment session and draft on their originating source", async () => {
  rememberSource("assessment", "mock-assessment-source-test", "mock");
  const fetchMock = vi.fn().mockResolvedValueOnce(new Response('{"id":"session-source-test","exercises":[]}', { status: 200 }))
    .mockResolvedValueOnce(new Response('{"id":"attempt-source-test"}', { status: 200 }))
    .mockResolvedValueOnce(new Response('{"saved":true}', { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await learningApi.startAssessmentSession("mock-assessment-source-test");
  await learningApi.startAssessmentAttempt("session-source-test", "question");
  await learningApi.submitAssessmentAttempt("attempt-source-test", { type: "MULTIPLE_CHOICE", optionId: "a" });
  expect(fetchMock).toHaveBeenCalledTimes(3);
  for (const call of fetchMock.mock.calls) expect(String(call[0])).toContain("/__catemy_mock__/api/v1/");
});
it("rejects missing recognition before sending any answer", () => {
  rememberSource("practice-run", "recognition-test-run", "mock"); const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
  expect(() => learningApi.submitPracticeRun("recognition-test-run", { type: "SPEAK_NUMBER", transcript: "" })).toThrow();
  expect(fetchMock).not.toHaveBeenCalled();
});
it.each([401, 403, 404, 409, 422])("reports HTTP %s", async (status) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{}', { status })));
  await expect(api("/learning/test", { source: "real" })).rejects.toBeInstanceOf(ApiError);
});
