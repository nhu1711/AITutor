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

it("loads Error Evidence occurrences with their linked Attempt through the Teacher API", async () => {
  const occurrence = {
    evidenceId: 901, attemptId: 123, skillCode: "NUM-01", errorCode: "OBJECT_SELECTION_INCOMPLETE",
    errorName: "Chọn thiếu đối tượng", description: "Ghi nhận số lượng được chọn chưa đủ.", confidence: 0.9,
    observedAt: "2026-12-03T10:00:00Z", exerciseCode: "EX-N01-01", exerciseTitle: "Cùng đếm quả táo",
    exerciseVersion: 2, context: "PRACTICE", attemptNumber: 1,
    startedAt: "2026-12-03T09:58:00Z", submittedAt: "2026-12-03T10:00:00Z",
  };
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([occurrence]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(teacherApi.evidenceOccurrences(5, "NUM-01", "OBJECT_SELECTION_INCOMPLETE", 42))
    .resolves.toEqual([occurrence]);
  expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
    "/teacher/classes/5/evidence-groups/NUM-01/OBJECT_SELECTION_INCOMPLETE/students/42/occurrences",
  );
  expect(fetchMock).toHaveBeenCalledOnce();
});
