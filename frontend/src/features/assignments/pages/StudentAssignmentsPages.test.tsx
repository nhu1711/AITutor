import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { studentAssignmentApi } from "../api/studentAssignmentApi";
import { learningApi } from "../../learning/api/learningApi";
import {
  AssignedAssessmentPage,
  AssignedPracticePage,
  StudentAssignmentsPage,
} from "./StudentAssignmentsPages";
import type { Exercise } from "../../../types/learning";

vi.mock("../api/studentAssignmentApi", () => ({
  studentAssignmentApi: {
    list: vi.fn(),
    detail: vi.fn(),
    practiceExercises: vi.fn(),
    openPractice: vi.fn(),
    startAssessment: vi.fn(),
  },
}));

vi.mock("../../learning/api/learningApi", () => ({
  learningApi: {
    submitPracticeRun: vi.fn(),
    getPracticeHints: vi.fn().mockResolvedValue([]),
    getNextPracticeHint: vi.fn(),
    startAssessmentAttempt: vi.fn(),
    submitAssessmentAttempt: vi.fn(),
    completeAssessmentSession: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const sampleMcExercise: Exercise = {
  id: "exercise-n01-01",
  versionId: "v1",
  representationId: "rep-apples",
  code: "EX-N01-01",
  title: "Đếm số quả táo",
  type: "MULTIPLE_CHOICE",
  difficulty: "EASY",
  instruction: "Có bao nhiêu quả táo?",
  instructionTts: "Có bao nhiêu quả táo?",
  objects: [
    { id: "o1", label: "Quả táo 1", symbol: "🍎" },
    { id: "o2", label: "Quả táo 2", symbol: "🍎" },
    { id: "o3", label: "Quả táo 3", symbol: "🍎" },
  ],
  options: [
    { id: "opt-2", label: "2" },
    { id: "opt-3", label: "3" },
  ],
  skillId: "skill-num-01",
};

function renderWithRouter(initialEntry: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/student/assignments" element={<StudentAssignmentsPage />} />
          <Route
            path="/student/assignments/:assignmentId/practice"
            element={<AssignedPracticePage />}
          />
          <Route
            path="/student/assignments/:assignmentId/assessment"
            element={<AssignedAssessmentPage />}
          />
          <Route path="/student/profile/results" element={<div>Kết quả bài làm</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("UC-04 Student Assignments", () => {
  it("lists assignments by availability and filters by status", async () => {
    const now = Date.now();
    const future = new Date(now + 3600_000).toISOString();
    const farFuture = new Date(now + 7200_000).toISOString();
    const past = new Date(now - 3600_000).toISOString();

    vi.mocked(studentAssignmentApi.list).mockResolvedValue([
      {
        id: 1,
        title: "Luyện tập đếm số",
        kind: "PRACTICE",
        classroomName: "Lớp 1A",
        availableFrom: null,
        dueAt: future,
        status: "ASSIGNED",
        completedAt: null,
        publicContentIds: ["exercise-n01-01"],
      },
      {
        id: 2,
        title: "Kiểm tra tuần 1",
        kind: "ASSESSMENT",
        classroomName: "Lớp 1A",
        availableFrom: null,
        dueAt: future,
        status: "COMPLETED",
        completedAt: past,
        publicContentIds: ["assessment-num-01-a"],
      },
      {
        id: 3,
        title: "Bài sắp mở",
        kind: "PRACTICE",
        classroomName: "Lớp 1A",
        availableFrom: future,
        dueAt: farFuture,
        status: "ASSIGNED",
        completedAt: null,
        publicContentIds: ["exercise-n01-02"],
      },
      {
        id: 4,
        title: "Bài đã quá hạn",
        kind: "ASSESSMENT",
        classroomName: "Lớp 1A",
        availableFrom: null,
        dueAt: past,
        status: "ASSIGNED",
        completedAt: null,
        publicContentIds: ["assessment-num-01-a"],
      },
    ]);

    renderWithRouter("/student/assignments");

    expect(await screen.findByText("Luyện tập đếm số")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bắt đầu làm" })).toHaveAttribute(
      "href",
      "/student/assignments/1/practice",
    );
    expect(screen.getByRole("button", { name: "Chưa đến giờ mở" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Đã hết hạn" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Đã hoàn thành/ }));
    expect(screen.getByText("Kiểm tra tuần 1")).toBeInTheDocument();
    expect(screen.queryByText("Luyện tập đếm số")).not.toBeInTheDocument();
  });

  it("labels work the teacher handed out as a review as Ôn tập, apart from plain practice", async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    vi.mocked(studentAssignmentApi.list).mockResolvedValue([
      {
        id: 21,
        title: "Ôn tập Đếm đối tượng trong phạm vi 10",
        kind: "PRACTICE",
        classroomName: "Lớp 1A",
        availableFrom: null,
        dueAt: future,
        status: "ASSIGNED",
        completedAt: null,
        publicContentIds: ["exercise-n01-01", "exercise-n01-02"],
        review: true,
      },
      {
        id: 22,
        title: "Luyện tập viết số",
        kind: "PRACTICE",
        classroomName: "Lớp 1A",
        availableFrom: null,
        dueAt: future,
        status: "ASSIGNED",
        completedAt: null,
        publicContentIds: ["exercise-n01-03"],
        review: false,
      },
    ]);

    renderWithRouter("/student/assignments");

    const review = (await screen.findByText("Ôn tập Đếm đối tượng trong phạm vi 10")).closest("article")!;
    expect(within(review).getByText("Ôn tập")).toBeInTheDocument();
    expect(within(review).queryByText("Luyện tập")).not.toBeInTheDocument();
    const plain = screen.getByText("Luyện tập viết số").closest("article")!;
    expect(within(plain).getByText("Luyện tập")).toBeInTheDocument();
  });

  it("opens and submits an assigned practice exercise and shows completion banner", async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    vi.mocked(studentAssignmentApi.detail).mockResolvedValue({
      id: 10,
      title: "Bài luyện tập cô giao",
      kind: "PRACTICE",
      classroomName: "Lớp 1A",
      availableFrom: null,
      dueAt: future,
      status: "ASSIGNED",
      completedAt: null,
      publicContentIds: ["exercise-n01-01"],
    });
    vi.mocked(studentAssignmentApi.practiceExercises).mockResolvedValue([
      {
        exerciseId: "exercise-n01-01",
        lessonId: "lesson-num-count",
        lessonTitle: "Đếm số từ 0 đến 10",
        skillCode: "NUM-01",
        skillName: "Đếm đối tượng",
        completed: false,
        latestCorrect: null,
        activeRunId: null,
        exercise: sampleMcExercise,
      },
    ]);
    vi.mocked(studentAssignmentApi.openPractice).mockResolvedValue({
      assignmentId: 10,
      run: {
        id: "attempt-501",
        studentId: "42",
        exerciseId: "exercise-n01-01",
        exerciseVersionId: "v1",
        lessonId: "lesson-num-count",
        skillId: "skill-num-01",
        startedAt: new Date().toISOString(),
        status: "IN_PROGRESS",
        hintCount: 0,
        shownHints: [],
      },
    });
    vi.mocked(learningApi.submitPracticeRun).mockResolvedValue({
      attemptId: "attempt-501",
      correct: true,
      feedback: "Chính xác.",
    });

    renderWithRouter("/student/assignments/10/practice");

    expect(await screen.findByText("Có bao nhiêu quả táo?")).toBeInTheDocument();
    await waitFor(() =>
      expect(studentAssignmentApi.openPractice).toHaveBeenCalledWith(10, "exercise-n01-01"),
    );

    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra" }));

    expect(
      await screen.findByText("Em đã hoàn thành tất cả câu hỏi trong bài được giao!"),
    ).toBeInTheDocument();
    expect(learningApi.submitPracticeRun).toHaveBeenCalledWith("attempt-501", {
      type: "MULTIPLE_CHOICE",
      optionId: "opt-3",
    });
  });

  it("blocks retaking an already-completed assigned assessment without starting a new session", async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    vi.mocked(studentAssignmentApi.detail).mockResolvedValue({
      id: 20,
      title: "Bài kiểm tra giữa tuần",
      kind: "ASSESSMENT",
      classroomName: "Lớp 1A",
      availableFrom: null,
      dueAt: future,
      status: "COMPLETED",
      completedAt: new Date().toISOString(),
      publicContentIds: ["assessment-num-01-a"],
    });

    renderWithRouter("/student/assignments/20/assessment");

    expect(await screen.findByText(/Em đã hoàn thành bài kiểm tra này/)).toBeInTheDocument();
    expect(studentAssignmentApi.startAssessment).not.toHaveBeenCalled();
  });

  it("runs an assigned assessment end-to-end from start to completion", async () => {
    const future = new Date(Date.now() + 3600_000).toISOString();
    vi.mocked(studentAssignmentApi.detail).mockResolvedValue({
      id: 21,
      title: "Bài kiểm tra đếm số",
      kind: "ASSESSMENT",
      classroomName: "Lớp 1A",
      availableFrom: null,
      dueAt: future,
      status: "ASSIGNED",
      completedAt: null,
      publicContentIds: ["assessment-num-01-a"],
    });
    vi.mocked(studentAssignmentApi.startAssessment).mockResolvedValue({
      id: "session-801",
      assessmentId: "assessment-num-01-a",
      studentId: "42",
      skillId: "skill-num-01",
      startedAt: new Date().toISOString(),
      status: "IN_PROGRESS",
      questionSetVersion: "assignment-21",
      exerciseVersionIds: ["v1"],
      totalCount: 1,
      attemptNumber: 1,
      exercises: [sampleMcExercise],
      submittedExerciseIds: [],
    });
    vi.mocked(learningApi.startAssessmentAttempt).mockResolvedValue({
      id: "attempt-801",
      exerciseId: "exercise-n01-01",
      status: "IN_PROGRESS",
    });
    vi.mocked(learningApi.submitAssessmentAttempt).mockResolvedValue({ saved: true });
    vi.mocked(learningApi.completeAssessmentSession).mockResolvedValue({
      sessionId: "session-801",
      assessmentId: "assessment-num-01-a",
      correctCount: 1,
      total: 1,
      countedEvidence: true,
      mastery: "MASTERED",
      recommendation: "Em đã hoàn thành bài kiểm tra!",
    });

    renderWithRouter("/student/assignments/21/assessment");

    expect(await screen.findByText("Có bao nhiêu quả táo?")).toBeInTheDocument();
    await waitFor(() =>
      expect(learningApi.startAssessmentAttempt).toHaveBeenCalledWith(
        "session-801",
        "exercise-n01-01",
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu câu trả lời" }));
    await waitFor(() =>
      expect(learningApi.submitAssessmentAttempt).toHaveBeenCalledWith("attempt-801", {
        type: "MULTIPLE_CHOICE",
        optionId: "opt-3",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Nộp bài" }));
    expect(await screen.findByText("Em đã làm rất tốt!")).toBeInTheDocument();
    expect(screen.getByText("Em trả lời đúng 1/1 câu.")).toBeInTheDocument();
  });
});
