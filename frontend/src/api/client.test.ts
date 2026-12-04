import { afterEach, expect, it, vi } from "vitest";
import { api } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("routes NUM-01 through the real API with session CSRF and no mock identity", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: "csrf-test" }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ run: { id: "attempt-1" } }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await api("/learning/practice/exercises/exercise-n01-01/runs", { method: "POST", source: "real" });

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(String(fetchMock.mock.calls[1][0])).toContain("realLearning=1");
  const request = fetchMock.mock.calls[1][1] as RequestInit;
  expect(request.credentials).toBe("include");
  expect(request.headers).toMatchObject({ "X-XSRF-TOKEN": "csrf-test" });
  expect(request.headers).not.toHaveProperty("x-mock-student-id");
});

it("keeps another skill on the mock boundary", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await api("/learning/lessons/lesson-num-write/exercises", { source: "mock" });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0][0])).not.toContain("realLearning=1");
  expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toHaveProperty("x-mock-student-id");
});

it("keeps a numeric-prefixed mock assessment UUID on the mock boundary", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const fetchMock = vi.fn().mockImplementation(() =>
    Promise.resolve(new Response('{"saved":true}', { status: 200 })));
  vi.stubGlobal("fetch", fetchMock);

  await api("/learning/assessment-attempts/attempt-123e4567-e89b-12d3-a456-426614174000/submit", {
    method: "POST", source: "mock",
    body: { type: "MULTIPLE_CHOICE", optionId: "count-1" },
  });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0][0])).not.toContain("realLearning=1");
  expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toHaveProperty("x-mock-student-id");
});

it("sends Teacher mutations to the real API with CSRF and accepts 204", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: "csrf-teacher" }), { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);

  await api<void>("/teacher/classes/3/students/5", { method: "DELETE" });

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(String(fetchMock.mock.calls[1][0])).toContain("realLearning=1");
  expect((fetchMock.mock.calls[1][1] as RequestInit).headers).toMatchObject({
    "X-XSRF-TOKEN": "csrf-teacher",
  });
});

it("routes Parent mutations to the real API with session CSRF and no mock identity", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ token: "csrf-parent" }), { status: 200 }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ code: "a".repeat(43), expiresAt: "2026-12-03T10:00:00Z" }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  await api("/parent/link-code", { method: "POST" });

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(String(fetchMock.mock.calls[1][0])).toContain("realLearning=1");
  expect((fetchMock.mock.calls[1][1] as RequestInit).headers).toMatchObject({
    "X-XSRF-TOKEN": "csrf-parent",
  });
  expect((fetchMock.mock.calls[1][1] as RequestInit).headers).not.toHaveProperty("x-mock-student-id");
});
