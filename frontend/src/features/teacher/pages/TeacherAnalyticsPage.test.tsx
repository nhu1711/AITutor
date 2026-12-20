import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ApiError } from "../../../api/client";
import { teacherApi } from "../api/teacherApi";
import { TeacherAnalyticsPage } from "./TeacherAnalyticsPage";

const evidenceOccurrencesMock = vi.hoisted(() => vi.fn());

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), content: vi.fn(), classProgress: vi.fn(), evidenceGroups: vi.fn(), recommendations: vi.fn(),
  difficultyGroups: vi.fn(),
  refreshRecommendations: vi.fn(), reviewRecommendation: vi.fn(), studentLearning: vi.fn(), skillHistory: vi.fn(),
  evidenceOccurrences: evidenceOccurrencesMock,
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });
beforeEach(() => { vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([]); });

describe("TeacherAnalyticsPage", () => {
  it("labels practice evidence without an assessment in recommendations", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([{
      id: 7, studentId: 42, studentName: "Bé An", skillCode: "NUM-01",
      skillName: "Đếm đối tượng", type: "REVIEW", reason: "Error Evidence lặp lại; Mastery NOT_STARTED",
      evidenceAttemptCount: 2, masteryLevel: "NOT_STARTED", evidenceObservedAt: null,
      suggestedExerciseId: 11, suggestedExerciseTitle: "Đếm quả táo",
      exerciseChoices: [{ id: 11, title: "Đếm quả táo" }], status: "PENDING", assignmentId: null,
    }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText("Đã luyện 2 lượt, chưa làm bài đánh giá")).toBeInTheDocument();
    expect(screen.queryByText("Chưa bắt đầu")).not.toBeInTheDocument();
  });

  it("asks in-page confirmation before accepting a similar recommendation", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1", gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([{
      id: 7, studentId: 42, studentName: "Bé An", skillCode: "NUM-01", skillName: "Đếm đối tượng",
      type: "REVIEW", reason: "Lỗi lặp lại", evidenceAttemptCount: 2, masteryLevel: "DEVELOPING",
      evidenceObservedAt: null, suggestedExerciseId: 11, suggestedExerciseTitle: "Đếm quả táo",
      exerciseChoices: [{ id: 11, title: "Đếm quả táo" }], status: "PENDING", assignmentId: null,
    }]);
    vi.mocked(teacherApi.reviewRecommendation)
      .mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nBé An — bài #1", 409))
      .mockResolvedValueOnce({ recommendationId: 7, status: "ACCEPTED", assignmentId: 88 });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    fireEvent.click(await screen.findByRole("button", { name: "Duyệt đề xuất của Bé An" }, { timeout: 5_000 }));
    const dialog = await screen.findByRole("alertdialog", { name: "Có bài giao tương tự" });
    expect(teacherApi.reviewRecommendation).toHaveBeenCalledWith(7, expect.objectContaining({ decision: "ACCEPTED" }), false);
    fireEvent.click(within(dialog).getByRole("button", { name: "Vẫn giao bài" }));
    await waitFor(() => expect(teacherApi.reviewRecommendation).toHaveBeenCalledWith(7, expect.objectContaining({ decision: "ACCEPTED" }), true));
    expect(await screen.findByText("Đã tạo bài luyện tập #88.")).toBeInTheDocument();
  });

  it("explains practice before an assessment in the student profile", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [{
      studentId: 42, username: "be_an", fullName: "Bé An", masteredSkills: 0,
      developingSkills: 0, assessedSkills: 0, assignedWork: 0, completedWork: 0,
      assessmentAccuracyPercent: null, practiceAttempts: 3, practiceCorrect: 2,
      practiceAccuracyPercent: 67, practiceHintUses: 0, practiceAiSupportUses: 0,
    }] });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    vi.mocked(teacherApi.studentLearning).mockResolvedValue({ studentId: 42, skills: [{
      skillCode: "NUM-01", skillName: "Đếm đối tượng", masteryLevel: "NOT_STARTED",
      practiceAttempts: 3, practiceCorrect: 2, practiceHintUses: 0, practiceAiSupportUses: 0,
      completedAssessments: 0, latestAssessmentCorrect: null, latestAssessmentTotal: null,
      latestAssessedAt: null, evidenceStatus: "PRACTICE_ONLY", suggestedAction: "CONTINUE_PRACTICE",
      explanation: "Chưa bắt đầu đánh giá.",
    }] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByText("Bé An", { selector: "summary" }));
    expect(await screen.findByText("Đã luyện 3 lượt, chưa làm bài đánh giá")).toBeInTheDocument();
    expect(screen.queryByText("Chưa bắt đầu")).not.toBeInTheDocument();
  });

  it("includes students without assessments in the report level chart", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1", gradeId: 1, schoolYear: null, studentCount: 2 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [
      { studentId: 42, username: "an", fullName: "Bé An", masteredSkills: 1, developingSkills: 1, assessedSkills: 2,
        assignedWork: 1, completedWork: 1, assessmentAccuracyPercent: 60, practiceAttempts: 0, practiceCorrect: 0,
        practiceAccuracyPercent: null, practiceHintUses: 0, practiceAiSupportUses: 0 },
      { studentId: 43, username: "binh", fullName: "Bé Bình", masteredSkills: 0, developingSkills: 0, assessedSkills: 0,
        assignedWork: 0, completedWork: 0, assessmentAccuracyPercent: null, practiceAttempts: 0, practiceCorrect: 0,
        practiceAccuracyPercent: null, practiceHintUses: 0, practiceAiSupportUses: 0 },
    ] });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("img", { name: /Học sinh 2\. Đang tiến bộ: 1, Chưa đánh giá: 1/ })).toBeInTheDocument();
    expect(screen.getByText("Trung bình theo học sinh")).toBeInTheDocument();
  });

  it("handles a teacher with no classes without requesting class data", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tiến độ và cá nhân hóa" })).toBeInTheDocument());
    expect(teacherApi.classProgress).not.toHaveBeenCalled();
    expect(screen.getByText("Chưa có lớp")).toBeInTheDocument();
  });

  it("filters class progress by skill, activity, and a local date range while labeling current Mastery", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [{
      studentId: 42, username: "an", fullName: "Bé An", masteredSkills: 1,
      developingSkills: 0, assessedSkills: 1, assignedWork: 1, completedWork: 1,
      assessmentAccuracyPercent: null,
      practiceAttempts: 0, practiceCorrect: 0, practiceAccuracyPercent: null, practiceHintUses: 0, practiceAiSupportUses: 0,
    }] });
    vi.mocked(teacherApi.content).mockResolvedValue([{ id: 1, kind: "EXERCISE", code: "EX-N01-01",
      title: "Cùng đếm quả táo", gradeId: 1, skillCode: "NUM-01", skillName: "Đếm đối tượng" }]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText("Bé An", { selector: "summary" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc tiến độ theo kỹ năng" }), {
      target: { value: "NUM-01" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc tiến độ theo hoạt động" }), {
      target: { value: "PRACTICE" },
    });
    fireEvent.change(screen.getByLabelText("Lọc tiến độ từ ngày"), {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(screen.getByLabelText("Lọc tiến độ đến ngày"), {
      target: { value: "2026-12-02" },
    });

    await waitFor(() => expect(teacherApi.classProgress).toHaveBeenLastCalledWith(5, expect.objectContaining({
      skillCode: "NUM-01", activity: "PRACTICE", from: expect.any(String), to: expect.any(String),
    })));
    expect(await screen.findByRole("columnheader", { name: "Kỹ năng thành thạo" }))
      .toBeInTheDocument();
    expect(screen.getByText(/Bộ lọc ngày áp dụng/)).toBeInTheDocument();
  });

  it("shows a student's error count without exposing technical codes", async () => {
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

    expect((await screen.findAllByText("Chọn thiếu đối tượng")).length).toBeGreaterThan(0);
    const studentDisclosure = screen.getByText(/1 lượt · gần nhất .* · xem chi tiết/);
    expect(screen.queryByText(/NUM-01/)).not.toBeInTheDocument();
    expect(screen.getByTitle(/Lặp lại = cùng một lỗi/)).toBeInTheDocument();
    fireEvent.click(studentDisclosure);
    expect(await screen.findByText("Ghi nhận số lượng được chọn chưa đủ.")).toBeInTheDocument();
    expect(evidenceOccurrencesMock).toHaveBeenCalledWith(5, "NUM-01", "OBJECT_SELECTION_INCOMPLETE", 42);
    expect(screen.getByText("Cùng đếm quả táo")).toBeInTheDocument();
  });

  it("filters Error Evidence groups by the selected Skill", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.content).mockResolvedValue([
      { id: 1, kind: "EXERCISE", code: "EX-N01-01", title: "Đếm", gradeId: 1, skillCode: "NUM-01", skillName: "Đếm đồ vật" },
      { id: 2, kind: "EXERCISE", code: "EX-N02-01", title: "Đọc số", gradeId: 1, skillCode: "NUM-02", skillName: "Đọc số" },
    ]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([
      { skillCode: "NUM-01", errorCode: "E1", errorName: "Lỗi đếm", occurrences: 2,
        affectedStudents: 1, students: [] },
      { skillCode: "NUM-02", errorCode: "E2", errorName: "Lỗi đọc", occurrences: 1,
        affectedStudents: 1, students: [] },
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    expect((await screen.findAllByText("Lỗi đếm")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đếm đồ vật").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Lỗi đọc").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đọc số").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc nhóm lỗi theo kỹ năng" }), {
      target: { value: "NUM-02" },
    });
    expect(screen.queryAllByText("Lỗi đếm")).toHaveLength(0);
    expect(screen.getAllByText("Lỗi đọc").length).toBeGreaterThan(0);
  });

  it("separates stable patterns from single-attempt potential difficulties", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 2 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.content).mockResolvedValue([]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([{ skillCode: "NUM-01", errorCode: "ERR-1", errorName: "Bỏ sót đối tượng", occurrences: 3, affectedStudents: 2, students: [{ studentId: 42, fullName: "An", occurrences: 2, attemptCount: 2, lastObservedAt: "2026-12-03T10:00:00Z" }, { studentId: 43, fullName: "Bình", occurrences: 1, attemptCount: 1, lastObservedAt: "2026-12-03T10:00:00Z" }] }]);
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([
      { lessonId: 20, lessonCode: "LESSON-1", lessonTitle: "Cùng đếm", errorCode: "ERR-1",
        errorName: "Bỏ sót đối tượng", patternStatus: "STABLE_PATTERN", skillCodes: ["NUM-01", "NUM-02"],
        occurrences: 2, students: [{ studentId: 42, fullName: "An", attemptCount: 2, occurrences: 2,
          lastObservedAt: "2026-12-03T10:00:00Z" }] },
      { lessonId: 20, lessonCode: "LESSON-1", lessonTitle: "Cùng đếm", errorCode: "ERR-1",
        errorName: "Bỏ sót đối tượng", patternStatus: "POTENTIAL_DIFFICULTY", skillCodes: ["NUM-01"],
        occurrences: 1, students: [{ studentId: 43, fullName: "Bình", attemptCount: 1, occurrences: 1,
          lastObservedAt: "2026-12-03T10:00:00Z" }] },
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByText("Lỗi cần chú ý")).toBeInTheDocument();
    expect(await screen.findByText("Lặp lại", { selector: ".tc-error-card-title span" })).toBeInTheDocument();
    expect(teacherApi.difficultyGroups).toHaveBeenCalledWith(5);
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
        practiceAttempts: 0, practiceCorrect: 0, practiceAccuracyPercent: null, practiceHintUses: 0, practiceAiSupportUses: 0,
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
        practiceAiSupportUses: 0,
      }, {
        skillCode: "NUM-13", skillName: "Viết số đã nghe", masteryLevel: "NEARLY_MASTERED",
        practiceAttempts: 1, practiceCorrect: 1, practiceHintUses: 0,
        completedAssessments: 1, latestAssessmentCorrect: 3, latestAssessmentTotal: 5,
        latestAssessedAt: "2026-12-04T10:00:00Z", evidenceStatus: "ASSESSMENT_RECORDED",
        suggestedAction: "REVIEW", explanation: "Assessment đã hoàn tất.",
        practiceAiSupportUses: 0,
      }],
    });
    vi.mocked(teacherApi.skillHistory).mockResolvedValue({
      studentId: 42,
      skillCode: "NUM-02",
      practice: [{
        attemptId: 901, exerciseCode: "NUM02-P-01", exerciseVersion: 2, context: "PRACTICE",
        attemptNumber: 1, correct: true, hintCount: 1,
        startedAt: "2026-12-03T09:59:00Z", submittedAt: "2026-12-03T10:00:00Z", elapsedMs: 60_000, aiSupportCount: 0,
      }],
      assessments: [{
        sessionId: 801, attemptNumber: 1, correctCount: 7, totalCount: 11,
        startedAt: "2026-12-03T09:00:00Z", completedAt: "2026-12-03T09:05:00Z", elapsedMs: 300_000,
        attempts: [{
          attemptId: 902, exerciseCode: "NUM02-A-01", exerciseVersion: 3, context: "ASSESSMENT",
          attemptNumber: 1, correct: false, hintCount: 0,
          startedAt: "2026-12-03T09:00:00Z", submittedAt: "2026-12-03T09:01:00Z", elapsedMs: 60_000, aiSupportCount: 0,
        }],
      }],
      evidencedErrors: [],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    const studentSummary = await screen.findByText("Bé An", { selector: "summary" });
    // Must NOT eagerly call studentLearning or skillHistory before teacher expands the student
    expect(teacherApi.studentLearning).not.toHaveBeenCalled();
    expect(teacherApi.skillHistory).not.toHaveBeenCalled();

    fireEvent.click(studentSummary);
    expect(await screen.findByText("Đọc số từ 0 đến 10")).toBeInTheDocument();
    expect(screen.getByText("Lượt luyện tập giúp học sinh học thêm; mức thành thạo được xác định từ bài đánh giá.")).toBeInTheDocument();
    expect(screen.getByText("Bài đánh giá hiện tại chỉ cho hệ thống xác nhận tối đa mức Gần thành thạo.")).toBeInTheDocument();
    expect(screen.getByText("Đang phát triển", { selector: ".teacher-mastery-pill" })).toBeInTheDocument();
    expect(screen.getByText(/Luyện tập: 3\/4 đúng · 1 gợi ý/)).toBeInTheDocument();
    expect(screen.getByText(/Đánh giá: 1 lượt · gần nhất 7\/11/)).toBeInTheDocument();
    // Still must NOT call skillHistory until teacher clicks history details
    expect(teacherApi.skillHistory).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByText("Xem chi tiết lịch sử & lỗi ghi nhận")[0]);
    await waitFor(() => expect(teacherApi.skillHistory).toHaveBeenCalledWith(42, "NUM-02"));
    expect(await screen.findByText("Bài luyện tập · lượt 1 · Đúng")).toBeInTheDocument();
    expect(screen.getByText(/Phiên bản 2 · 1 gợi ý · 1 phút/)).toBeInTheDocument();
    expect(screen.getByText("Lượt 1 · 7/11 đúng")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Chi tiết câu hỏi (1)"));
    expect(await screen.findByText("Câu hỏi · Chưa đúng")).toBeInTheDocument();
  });
});
