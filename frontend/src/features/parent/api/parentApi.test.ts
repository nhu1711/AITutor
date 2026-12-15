import { afterEach, expect, it, vi } from "vitest";
import { parentApi } from "./parentApi";

afterEach(() => vi.unstubAllGlobals());

it("shows a user-safe message for malformed Parent link codes without sending them", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  await expect(parentApi.link("invalid-code")).rejects.toThrow(
    "Mã liên kết không hợp lệ hoặc đã hết hạn.",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

it("rejects a malformed Parent API response at the transport boundary", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([
    { studentId: "7", fullName: "Student", gradeName: "Grade 1", linkedAt: "2026-12-03T10:00:00Z" },
  ]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(parentApi.children()).rejects.toThrow();
  expect(fetchMock).toHaveBeenCalledOnce();
});

it("sends the browser time zone with Parent date-range reports", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    studentId: 7,
    from: "2026-12-13",
    to: "2026-12-13",
    practiceAttempts: 0,
    practiceCorrect: 0,
    practiceAccuracyPercent: null,
    hintUses: 0,
    completedAssessments: 0,
    assessmentCorrect: 0,
    assessmentQuestions: 0,
    assessmentAccuracyPercent: null,
    assignedWork: 0,
    completedWork: 0,
    studyTimeMs: 0,
    skills: [],
  }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await parentApi.report(7, "2026-12-13", "2026-12-13");

  const requestedUrl = new URL(fetchMock.mock.calls[0][0] as string);
  expect(requestedUrl.searchParams.get("from")).toBe("2026-12-13");
  expect(requestedUrl.searchParams.get("to")).toBe("2026-12-13");
  expect(requestedUrl.searchParams.get("timeZone")).toBe(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
});
