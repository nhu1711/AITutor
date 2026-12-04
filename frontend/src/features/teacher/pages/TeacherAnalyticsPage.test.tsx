import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherAnalyticsPage } from "./TeacherAnalyticsPage";

const evidenceOccurrencesMock = vi.hoisted(() => vi.fn());

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), content: vi.fn(), classProgress: vi.fn(), evidenceGroups: vi.fn(), recommendations: vi.fn(),
  refreshRecommendations: vi.fn(), reviewRecommendation: vi.fn(), studentLearning: vi.fn(), skillHistory: vi.fn(),
  evidenceOccurrences: evidenceOccurrencesMock,
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("TeacherAnalyticsPage", () => {
  it("handles a teacher with no classes without requesting class data", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tiến độ và cá nhân hóa" })).toBeInTheDocument());
    expect(teacherApi.classProgress).not.toHaveBeenCalled();
    expect(screen.getByText("Chưa có lớp")).toBeInTheDocument();
  });

  it("opens the stored Attempt details for one Error Evidence student", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.content).mockResolvedValue([{ id: 1, kind: "EXERCISE", code: "EX-N01-01", title: "Cùng đếm quả táo", gradeId: 1, skillCode: "NUM-01", skillName: "Đếm đối tượng" }]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([{
      skillCode: "NUM-01", errorCode: "OBJECT_SELECTION_INCOMPLETE", errorName: "Chọn thiếu đối tượng",
      occurrences: 1, affectedStudents: 1, students: [{ studentId: 42, fullName: "An",
        occurrences: 1, attemptCount: 1, lastObservedAt: "2026-12-03T10:00:00Z" }],
    }]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    evidenceOccurrencesMock.mockResolvedValue([{
      evidenceId: 901, attemptId: 123, skillCode: "NUM-01", errorCode: "OBJECT_SELECTION_INCOMPLETE",
      errorName: "Chọn thiếu đối tượng", description: "Ghi nhận số lượng được chọn chưa đủ.", confidence: 0.9,
      observedAt: "2026-12-03T10:00:00Z", exerciseCode: "EX-N01-01", exerciseTitle: "Cùng đếm quả táo",
      exerciseVersion: 2, context: "PRACTICE", attemptNumber: 1,
      startedAt: "2026-12-03T09:58:00Z", submittedAt: "2026-12-03T10:00:00Z",
    }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    const studentDisclosure = await screen.findByText(/An · 1 lần quan sát từ 1 lượt làm riêng biệt/);
    expect(await screen.findByText("Đếm đối tượng · Chọn thiếu đối tượng")).toBeInTheDocument();
    expect(screen.queryByText(/NUM-01/)).not.toBeInTheDocument();
    expect(screen.getByText(/Ngưỡng kỹ thuật tạm thời: cùng loại lỗi/)).toBeInTheDocument();
    fireEvent.click(studentDisclosure);
    await waitFor(() => expect(evidenceOccurrencesMock).toHaveBeenCalledWith(
      5, "NUM-01", "OBJECT_SELECTION_INCOMPLETE", 42,
    ));
    expect(await screen.findByText("Lượt làm #123 · Cùng đếm quả táo · phiên bản 2")).toBeInTheDocument();
    expect(screen.getByText(/Luyện tập · lượt 1/)).toBeInTheDocument();
    expect(screen.getByText(/Ghi nhận số lượng được chọn chưa đủ\./)).toBeInTheDocument();
  });

  it("lazy-loads student learning profile and skill history with Vietnamese labels", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({
      classroomId: 5,
      students: [{
        studentId: 42, username: "be_an", fullName: "Bé An",
        masteredSkills: 1, developingSkills: 1, assessedSkills: 2,
        assignedWork: 3, completedWork: 2, assessmentAccuracyPercent: 85,
      }],
    });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    vi.mocked(teacherApi.studentLearning).mockResolvedValue({
      studentId: 42,
      skills: [{
        skillCode: "NUM-02", skillName: "Đọc số từ 0 đến 10", masteryLevel: "DEVELOPING",
        practiceAttempts: 4, practiceCorrect: 3, practiceHintUses: 1,
        completedAssessments: 1, latestAssessmentCorrect: 7, latestAssessmentTotal: 11,
        latestAssessedAt: "2026-12-03T10:00:00Z", evidenceStatus: "ASSESSMENT_RECORDED",
        suggestedAction: "REVIEW", explanation: "Assessment đã hoàn tất nhưng Mastery chưa đạt mức MASTERED.",
      }],
    });
    vi.mocked(teacherApi.skillHistory).mockResolvedValue({
      studentId: 42, skillCode: "NUM-02", practice: [], assessments: [], evidencedErrors: [],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    const studentSummary = await screen.findByText("Bé An");
    // Must NOT eagerly call studentLearning or skillHistory before teacher expands the student
    expect(teacherApi.studentLearning).not.toHaveBeenCalled();
    expect(teacherApi.skillHistory).not.toHaveBeenCalled();

    fireEvent.click(studentSummary);
    expect(await screen.findByText("Đọc số từ 0 đến 10")).toBeInTheDocument();
    expect(screen.getByText("Đang phát triển")).toBeInTheDocument();
    expect(screen.getByText(/Luyện tập: 3\/4 đúng · 1 gợi ý/)).toBeInTheDocument();
    expect(screen.getByText(/Đánh giá: 1 lượt · gần nhất 7\/11/)).toBeInTheDocument();
    // Still must NOT call skillHistory until teacher clicks history details
    expect(teacherApi.skillHistory).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Xem chi tiết lịch sử & lỗi ghi nhận"));
    await waitFor(() => expect(teacherApi.skillHistory).toHaveBeenCalledWith(42, "NUM-02"));
  });
});
