import { afterEach, describe, expect, it, vi } from "vitest";
import { boundSource } from "../../learning/api/learningSource";
import { studentAssignmentApi } from "./studentAssignmentApi";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  sessionStorage.clear();
});

describe("studentAssignmentApi", () => {
  it("validates assignment list responses at the transport boundary", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: "bad-id" }]), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(studentAssignmentApi.list()).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("loads assigned practice exercises and binds exercise/run sources to real", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            exerciseId: "ops01-p1",
            lessonId: "lesson-ops-01",
            lessonTitle: "Phép cộng trong phạm vi 10",
            skillCode: "OPS-01",
            skillName: "Cộng phạm vi 10",
            completed: false,
            latestCorrect: null,
            activeRunId: "attempt-9001",
            exercise: { id: "ops01-p1", type: "OPS_ACTIVITY", title: "Cộng táo" },
          },
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const items = await studentAssignmentApi.practiceExercises(12);
    expect(items).toHaveLength(1);
    expect(items[0].lessonId).toBe("lesson-ops-01");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/learning/assignments/12/exercises?realLearning=1",
    );
    expect(boundSource("exercise", "ops01-p1")).toBe("real");
    expect(boundSource("practice-run", "attempt-9001")).toBe("real");
  });

  it("opens assigned practice with CSRF and binds the returned run to real", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: "csrf-assign" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            assignmentId: 12,
            run: {
              id: "attempt-9002",
              studentId: "42",
              exerciseId: "exercise-n01-01",
              exerciseVersionId: "v1",
              lessonId: "lesson-num-count",
              skillId: "skill-num-01",
              startedAt: "2026-12-04T10:00:00Z",
              status: "IN_PROGRESS",
              hintCount: 0,
              shownHints: [],
            },
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const opened = await studentAssignmentApi.openPractice(12, "exercise-n01-01");
    expect(opened.run.id).toBe("attempt-9002");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).headers).toMatchObject({
      "X-XSRF-TOKEN": "csrf-assign",
    });
    expect(boundSource("practice-run", "attempt-9002")).toBe("real");
  });

  it("starts assigned assessment with CSRF and binds session and exercises to real", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: "csrf-assess" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "session-7001",
            assessmentId: "assessment-num-01-a",
            studentId: "42",
            skillId: "skill-num-01",
            startedAt: "2026-12-04T10:00:00Z",
            status: "IN_PROGRESS",
            questionSetVersion: "assignment-15",
            exerciseVersionIds: ["v1"],
            totalCount: 1,
            attemptNumber: 1,
            exercises: [{ id: "asmt-q1", type: "MULTIPLE_CHOICE" }],
            submittedExerciseIds: [],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const session = await studentAssignmentApi.startAssessment(15);
    expect(session.id).toBe("session-7001");
    expect(boundSource("session", "session-7001")).toBe("real");
    expect(boundSource("exercise", "asmt-q1")).toBe("real");
  });
});
