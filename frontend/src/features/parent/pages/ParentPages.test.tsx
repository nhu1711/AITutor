import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import { ParentDashboardPage, StudentParentLinkPage } from "./ParentPages";

vi.mock("../api/parentApi", () => ({ parentApi: {
  children: vi.fn(), issueCode: vi.fn(), link: vi.fn(), unlink: vi.fn(),
  progress: vi.fn(), report: vi.fn(),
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

  it("labels Mastery as current when the report is filtered by dates", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([
      { studentId: 11, fullName: "Student fixture", gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" },
    ]);
    vi.mocked(parentApi.progress).mockResolvedValue({
      studentId: 11, fullName: "Student fixture", gradeName: "Lớp 1", from: "2026-01-01", to: "2026-01-31",
      skills: [{ skillCode: "NUM-01", skillName: "Counting", masteryLevel: "DEVELOPING", masteryScore: 0.5,
        practiceAttempts: 1, practiceCorrect: 0, hintUses: 0, completedAssessments: 0,
        latestAssessmentCorrect: null, latestAssessmentTotal: null, latestAssessmentAt: null }],
      activities: [], assignments: [],
    });
    vi.mocked(parentApi.report).mockResolvedValue({
      studentId: 11, from: "2026-01-01", to: "2026-01-31", practiceAttempts: 1, practiceCorrect: 0,
      practiceAccuracyPercent: 0, hintUses: 0, completedAssessments: 0, assessmentCorrect: 0,
      assessmentQuestions: 0, assessmentAccuracyPercent: null, assignedWork: 0, completedWork: 0, skills: [],
    });
    renderPage(<ParentDashboardPage />);
    expect(await screen.findByText(/Các hoạt động trong báo cáo được lọc theo khoảng ngày; Mastery là mức hiện tại/)).toBeInTheDocument();
    expect(screen.getByText(/Mastery: DEVELOPING/)).toBeInTheDocument();
  });
});
