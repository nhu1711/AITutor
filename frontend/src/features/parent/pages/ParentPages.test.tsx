import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import { ParentDashboardPage, StudentParentLinkPage } from "./ParentPages";

vi.mock("../api/parentApi", () => ({ parentApi: {
  children: vi.fn(), issueCode: vi.fn(), link: vi.fn(), unlink: vi.fn(),
  progress: vi.fn(), report: vi.fn(), assignments: vi.fn(), assignmentDetail: vi.fn(), skillHistory: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function renderPage(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>);
}

describe("Parent pages", () => {
  it("lets a student request a one-time parent link code", async () => {
    vi.mocked(parentApi.issueCode).mockResolvedValue({ code: "sample-one-time-code", expiresAt: "2026-12-03T12:00:00Z" });
    renderPage(<StudentParentLinkPage />);
    fireEvent.click(screen.getByRole("button", { name: "Tạo mã liên kết" }));
    expect(await screen.findByText("sample-one-time-code")).toBeInTheDocument();
    expect(parentApi.issueCode).toHaveBeenCalledOnce();
  });

  it("shows an empty state when a parent has no linked children", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([]);
    renderPage(<ParentDashboardPage />);
    await waitFor(() => expect(screen.getByText("Chưa có tài khoản học sinh được liên kết.")).toBeInTheDocument());
  });

  it("shows the expected validation message when a link code is rejected", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([]);
    vi.mocked(parentApi.link).mockRejectedValue(
      new Error("Mã liên kết không hợp lệ hoặc đã hết hạn."),
    );
    renderPage(<ParentDashboardPage />);
    fireEvent.change(await screen.findByLabelText("Mã liên kết"), { target: { value: "invalid-code" } });
    fireEvent.click(screen.getByRole("button", { name: /^Liên kết$/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Mã liên kết không hợp lệ hoặc đã hết hạn.",
    );
  });

  it("labels Mastery as current when the report is filtered by dates", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([
      { studentId: 11, fullName: "Student fixture", gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" },
    ]);
    vi.mocked(parentApi.progress).mockResolvedValue({
      studentId: 11, fullName: "Student fixture", gradeName: "Lớp 1", from: "2026-01-01", to: "2026-01-31",
      skills: [{ skillCode: "NUM-01", skillName: "Counting", masteryLevel: "DEVELOPING", masteryScore: 0.5,
        practiceAttempts: 1, practiceCorrect: 0, hintUses: 0, completedAssessments: 0,
        latestAssessmentCorrect: null, latestAssessmentTotal: null, latestAssessmentAt: null, aiSupportUses: 0 }],
      activities: [], assignments: [],
    });
    vi.mocked(parentApi.report).mockResolvedValue({
      studentId: 11, from: "2026-01-01", to: "2026-01-31", practiceAttempts: 1, practiceCorrect: 0,
      practiceAccuracyPercent: 0, hintUses: 0, completedAssessments: 0, assessmentCorrect: 0,
      assessmentQuestions: 0, assessmentAccuracyPercent: null, assignedWork: 0, completedWork: 0,
      studyTimeMs: 540000, skills: [], aiSupportUses: 0,
    });
    vi.mocked(parentApi.assignments).mockResolvedValue([]);
    renderPage(<ParentDashboardPage />);
    expect(await screen.findByText(/Các hoạt động trong báo cáo được lọc theo khoảng ngày; Mastery là mức hiện tại/)).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử Mastery chỉ gồm các mức được ghi/)).toHaveTextContent("không tái dựng Mastery quá khứ từ mức hiện tại");
    expect(screen.getAllByText("Đang phát triển").length).toBeGreaterThan(0);
    expect(screen.getAllByText("(mức hiện tại)").length).toBeGreaterThan(0);
    expect(screen.getByText("9 phút")).toBeInTheDocument();
  });

  it.each([
    { label: "reversed", from: "2026-12-12", to: "2026-12-11" },
    { label: "longer than 365 days", from: "2025-12-11", to: "2026-12-12" },
  ])("shows a validation message for a $label report range without refetching", async ({ from, to }) => {
    vi.mocked(parentApi.children).mockResolvedValue([{ studentId: 11, fullName: "Student fixture",
      gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" }]);
    vi.mocked(parentApi.progress).mockResolvedValue({ studentId: 11, fullName: "Student fixture",
      gradeName: "Lớp 1", from: "2026-12-01", to: "2026-12-12", skills: [], activities: [], assignments: [] });
    vi.mocked(parentApi.report).mockResolvedValue({ studentId: 11, from: "2026-12-01", to: "2026-12-12",
      practiceAttempts: 0, practiceCorrect: 0, practiceAccuracyPercent: null, hintUses: 0,
      completedAssessments: 0, assessmentCorrect: 0, assessmentQuestions: 0,
      assessmentAccuracyPercent: null, assignedWork: 0, completedWork: 0, studyTimeMs: 0, skills: [], aiSupportUses: 0 });
    vi.mocked(parentApi.assignments).mockResolvedValue([]);
    renderPage(<ParentDashboardPage />);
    expect(await screen.findByText(/Luyện tập đúng/)).toBeInTheDocument();
    const reportCalls = vi.mocked(parentApi.report).mock.calls.length;
    const progressCalls = vi.mocked(parentApi.progress).mock.calls.length;

    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: to } });
    await waitFor(() => expect(parentApi.report).toHaveBeenCalledTimes(reportCalls + 1));
    await waitFor(() => expect(parentApi.progress).toHaveBeenCalledTimes(progressCalls + 1));
    const reportCallsForValidRange = vi.mocked(parentApi.report).mock.calls.length;
    const progressCallsForValidRange = vi.mocked(parentApi.progress).mock.calls.length;
    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: from } });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Khoảng thời gian phải nằm trong 365 ngày và ngày bắt đầu không sau ngày kết thúc.",
    );
    expect(parentApi.report).toHaveBeenCalledTimes(reportCallsForValidRange);
    expect(parentApi.progress).toHaveBeenCalledTimes(progressCallsForValidRange);
  });

  it("filters assigned work and loads only the selected completed result", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([{ studentId: 11, fullName: "Student fixture",
      gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" }]);
    vi.mocked(parentApi.progress).mockResolvedValue({ studentId: 11, fullName: "Student fixture",
      gradeName: "Lớp 1", from: "2026-12-01", to: "2026-12-12", skills: [], activities: [], assignments: [] });
    vi.mocked(parentApi.report).mockResolvedValue({ studentId: 11, from: "2026-12-01", to: "2026-12-12",
      practiceAttempts: 0, practiceCorrect: 0, practiceAccuracyPercent: null, hintUses: 0,
      completedAssessments: 0, assessmentCorrect: 0, assessmentQuestions: 0,
      assessmentAccuracyPercent: null, assignedWork: 0, completedWork: 0, studyTimeMs: 0, skills: [], aiSupportUses: 0 });
    vi.mocked(parentApi.assignments).mockResolvedValue([
      { assignmentId: 9, title: "Bài tập A", kind: "PRACTICE", status: "COMPLETED",
        assignedAt: "2026-12-12T00:00:00Z", availableFrom: null, dueAt: null, contentCount: 1 },
      { assignmentId: 10, title: "Bài đánh giá B", kind: "ASSESSMENT", status: "ASSIGNED",
        assignedAt: "2026-12-12T00:00:00Z", availableFrom: null, dueAt: null, contentCount: 1 },
    ]);
    vi.mocked(parentApi.assignmentDetail).mockResolvedValue({ assignmentId: 9,
      title: "Bài tập A", kind: "PRACTICE", status: "COMPLETED",
      assignedAt: "2026-12-12T00:00:00Z", availableFrom: null, dueAt: null,
      completedAt: "2026-12-12T01:00:00Z", contentTitles: ["Cùng đếm quả táo"],
      practiceAttempts: 1, practiceCorrect: 1, assessmentCorrect: null, assessmentTotal: null });
    renderPage(<ParentDashboardPage />);
    fireEvent.click(await screen.findByRole("tab", { name: /Bài được giao/ }));
    expect(await screen.findByText("Bài tập A")).toBeInTheDocument();
    expect(screen.getAllByText("Đã hoàn thành").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Loại hoạt động"), { target: { value: "PRACTICE" } });
    expect(screen.queryByText("Bài đánh giá B")).not.toBeInTheDocument();
    expect(parentApi.assignmentDetail).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Xem chi tiết"));
    await waitFor(() => expect(parentApi.assignmentDetail).toHaveBeenCalledWith(11, 9));
    expect(await screen.findByText(/Luyện tập đúng 1\/1 lượt/)).toBeInTheDocument();
  });

  it("opens one skill's history with recorded Mastery and asks before unlinking", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([{ studentId: 11, fullName: "Bé An",
      gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" }]);
    vi.mocked(parentApi.progress).mockResolvedValue({ studentId: 11, fullName: "Bé An", gradeName: "Lớp 1",
      from: "2026-12-01", to: "2026-12-12", activities: [], assignments: [],
      skills: [{ skillCode: "NUM-01", skillName: "Đếm đến 10", masteryLevel: "DEVELOPING", masteryScore: 0.4,
        practiceAttempts: 3, practiceCorrect: 1, hintUses: 2, completedAssessments: 1,
        latestAssessmentCorrect: 3, latestAssessmentTotal: 5, latestAssessmentAt: "2026-12-05T10:00:00Z", aiSupportUses: 1 }] });
    vi.mocked(parentApi.report).mockResolvedValue({ studentId: 11, from: "2026-12-01", to: "2026-12-12",
      practiceAttempts: 3, practiceCorrect: 1, practiceAccuracyPercent: 33, hintUses: 2,
      completedAssessments: 1, assessmentCorrect: 3, assessmentQuestions: 5,
      assessmentAccuracyPercent: 60, assignedWork: 0, completedWork: 0, studyTimeMs: 0, skills: [], aiSupportUses: 1 });
    vi.mocked(parentApi.assignments).mockResolvedValue([]);
    vi.mocked(parentApi.skillHistory).mockResolvedValue({ studentId: 11, skillCode: "NUM-01",
      skillName: "Đếm đến 10", currentMasteryLevel: "DEVELOPING", currentMasteryScore: 0.4,
      from: "2026-12-01", to: "2026-12-12", practice: [], assessments: [],
      masteryHistory: [{ sessionId: 5, completedAt: "2026-12-05T10:00:00Z", masteryLevel: "DEVELOPING",
        correctCount: 3, questionCount: 5, normalizedScore: 0.6 }] });
    renderPage(<ParentDashboardPage />);

    expect(await screen.findByText("Trong đó 1 lần hỏi trợ lý AI")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Kỹ năng cần chú ý/ })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Xem lịch sử" })[0]);
    const drawer = await screen.findByRole("dialog", { name: "Đếm đến 10" });
    expect(await within(drawer).findByText("Đúng 3/5 câu")).toBeInTheDocument();
    expect(parentApi.skillHistory).toHaveBeenCalledWith(11, "NUM-01", undefined, undefined);
    fireEvent.click(within(drawer).getByRole("button", { name: "Đóng" }));

    fireEvent.click(screen.getByRole("button", { name: "Hủy liên kết" }));
    const confirm = screen.getByRole("alertdialog", { name: "Hủy liên kết với Bé An?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Hủy" }));
    expect(parentApi.unlink).not.toHaveBeenCalled();
  });
});
