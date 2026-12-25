import { afterEach, expect, it, vi } from "vitest";
import { teacherApi } from "./teacherApi";

afterEach(() => vi.unstubAllGlobals());

it("rejects a malformed Teacher API response at the transport boundary", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(
    JSON.stringify({ classroomId: "not-an-id", students: [] }),
    { status: 200 },
  ));
  vi.stubGlobal("fetch", fetchMock);

  await expect(teacherApi.classProgress(3)).rejects.toThrow();
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("serializes class progress filters for the real API", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(
    JSON.stringify({ classroomId: 3, students: [] }), { status: 200 },
  ));
  vi.stubGlobal("fetch", fetchMock);

  await teacherApi.classProgress(3, {
    skillCode: "NUM-01",
    activity: "PRACTICE",
    from: "2026-12-01T00:00:00.000Z",
    to: "2026-12-03T00:00:00.000Z",
  });

  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
  expect(requestedUrl.pathname).toBe("/api/v1/teacher/classes/3/progress");
  expect(requestedUrl.searchParams.get("skillCode")).toBe("NUM-01");
  expect(requestedUrl.searchParams.get("activity")).toBe("PRACTICE");
  expect(requestedUrl.searchParams.get("from")).toBe("2026-12-01T00:00:00.000Z");
  expect(requestedUrl.searchParams.get("to")).toBe("2026-12-03T00:00:00.000Z");
});

it("loads the questions a class currently has wrong, each linked to its latest wrong attempt", async () => {
  const wrongQuestion = {
    studentId: 42, fullName: "Bé An", lessonId: 3, lessonCode: "L-NUM-01", lessonTitle: "Đếm đối tượng trong phạm vi 10",
    skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10", exerciseId: 9, exerciseCode: "EX-N01-01",
    exerciseTitle: "Cùng đếm quả táo", attemptId: 123, context: "PRACTICE", attemptNumber: 2, observedAt: "2026-12-03T10:00:00Z",
  };
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([wrongQuestion]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(teacherApi.currentErrors(5)).resolves.toEqual([wrongQuestion]);
  expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/teacher/classes/5/current-errors");
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("rejects a current error that names an unknown context", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
    studentId: 42, fullName: "Bé An", lessonId: 3, lessonCode: "L", lessonTitle: "Bài", skillCode: "NUM-01", skillName: "Kỹ năng",
    exerciseId: 9, exerciseCode: "EX", exerciseTitle: "Câu", attemptId: 1, context: "OTHER", attemptNumber: 1, observedAt: "2026-12-03T10:00:00Z",
  }]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(teacherApi.currentErrors(5)).rejects.toThrow();
});

it("reviews a group of suggestions, one per wrong question, with a due date in one request", async () => {
  const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({
    status: "ACCEPTED", reviewed: 2, assignmentIds: [70],
  }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  const items = [{ studentId: 3, exerciseId: 21, attemptId: 100 }, { studentId: 3, exerciseId: 22, attemptId: 101, assignExerciseId: 23 }];
  await expect(teacherApi.reviewRecommendationGroup(5, {
    items, decision: "ACCEPTED", dueAt: "2026-12-20T10:00:00.000Z",
  })).resolves.toEqual({ status: "ACCEPTED", reviewed: 2, assignmentIds: [70] });

  const [url, init] = fetchMock.mock.calls.find(([called]) => String(called).includes("review-batch")) ?? [];
  const requestedUrl = new URL(String(url), "http://localhost");
  expect(requestedUrl.pathname).toBe("/api/v1/teacher/classes/5/recommendations/review-batch");
  expect(requestedUrl.searchParams.get("confirmedSimilar")).toBe("false");
  expect(JSON.parse(String((init as RequestInit).body))).toMatchObject({ items, decision: "ACCEPTED", dueAt: "2026-12-20T10:00:00.000Z" });
});

it("sends the optional period to the student learning profile", async () => {
  const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({
    studentId: 42, skills: [], from: "2026-12-01T00:00:00Z", to: null,
  }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await teacherApi.studentLearning(42, { from: "2026-12-01T00:00:00Z" });
  await teacherApi.studentLearning(42);

  const withPeriod = new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
  expect(withPeriod.searchParams.get("from")).toBe("2026-12-01T00:00:00Z");
  expect(withPeriod.searchParams.has("to")).toBe(false);
  const withoutPeriod = new URL(String(fetchMock.mock.calls[1]?.[0]), "http://localhost");
  expect(withoutPeriod.searchParams.has("from") || withoutPeriod.searchParams.has("to")).toBe(false);
});
