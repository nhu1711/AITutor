import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherSkillHistoryPage } from "./TeacherSkillHistoryPage";

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  students: vi.fn(), studentLearning: vi.fn(), skillHistory: vi.fn(), content: vi.fn(), currentErrors: vi.fn(), attemptReview: vi.fn(),
} }));
vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 10, setClassId: vi.fn(), classes: [{ id: 10, name: "Lớp 1A" }], pendingApproval: false }),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="Đường dẫn hiện tại">{`${location.pathname}${location.search}`}</output>;
}

const attempt = (attemptId: number, correct: boolean, over: Record<string, unknown> = {}) => ({
  attemptId, exerciseCode: "NUM04-A01", exerciseVersion: 1, context: "ASSESSMENT", attemptNumber: 1, correct, hintCount: 0,
  startedAt: null, submittedAt: `2026-12-13T09:0${attemptId % 10}:00Z`, elapsedMs: null, aiSupportCount: 0, ...over,
});

function renderPage() {
  vi.mocked(teacherApi.students).mockResolvedValue([{ id: 42, username: "be_an", fullName: "Bé An", gradeId: 1 }]);
  vi.mocked(teacherApi.studentLearning).mockResolvedValue({ studentId: 42, skills: [{
    skillCode: "NUM-04", skillName: "Sắp thứ tự số trong phạm vi 10 (NUM-04)", masteryLevel: "DEVELOPING", practiceAttempts: 2, practiceCorrect: 1,
    practiceHintUses: 0, completedAssessments: 2, latestAssessmentCorrect: 2, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-13T09:58:35Z",
    evidenceStatus: "ASSESSMENT_RECORDED", suggestedAction: "REVIEW", explanation: "", practiceAiSupportUses: 0,
  }] });
  vi.mocked(teacherApi.content).mockResolvedValue([{ id: 1, kind: "EXERCISE", code: "NUM04-P05", title: "Sắp xếp các số", gradeId: 1, skillCode: "NUM-04" }] as never);
  vi.mocked(teacherApi.currentErrors).mockResolvedValue([{
    studentId: 42, fullName: "Bé An", lessonId: 4, lessonCode: "L4", lessonTitle: "Sắp thứ tự số", skillCode: "NUM-04", skillName: "Sắp thứ tự số",
    exerciseId: 7, exerciseCode: "NUM04-A01", exerciseTitle: "Điền số còn thiếu", attemptId: 903, context: "ASSESSMENT", attemptNumber: 2, observedAt: "2026-12-13T09:03:00Z",
  }]);
  vi.mocked(teacherApi.skillHistory).mockResolvedValue({ studentId: 42, skillCode: "NUM-04",
    practice: [
      attempt(801, false, { exerciseCode: "NUM04-P05", context: "PRACTICE", submittedAt: "2026-12-12T18:21:00Z" }),
      attempt(802, true, { exerciseCode: "NUM04-P05", context: "PRACTICE", attemptNumber: 2, submittedAt: "2026-12-13T18:21:00Z", hintCount: 1 }),
    ],
    assessments: [
      { sessionId: 1, attemptNumber: 1, correctCount: 4, totalCount: 5, startedAt: null, completedAt: "2026-12-10T09:58:35Z", elapsedMs: null,
        attempts: [attempt(901, true, { submittedAt: "2026-12-10T09:01:00Z" })] },
      { sessionId: 2, attemptNumber: 2, correctCount: 2, totalCount: 5, startedAt: null, completedAt: "2026-12-13T09:58:35Z", elapsedMs: null,
        attempts: [attempt(902, true), attempt(903, false)] },
    ] });
  vi.mocked(teacherApi.attemptReview).mockResolvedValue({
    attemptId: 903, studentId: 42, exerciseTitle: "Điền số còn thiếu", context: "ASSESSMENT", attemptNumber: 2, correct: false, submittedAt: "2026-12-13T09:03:00Z",
    question: { type: "MULTIPLE_CHOICE", instruction: "Số nào còn thiếu?", options: [{ id: "a", label: "3" }, { id: "b", label: "4" }] },
    answer: { type: "MULTIPLE_CHOICE", optionId: "a" }, correctAnswer: { type: "MULTIPLE_CHOICE", optionId: "b" }, hints: [],
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[{
    pathname: "/teacher/students/42/learning", search: "?skill=NUM-04", state: { from: "/teacher/errors/students/42?lesson=4" },
  }]}><Routes>
    <Route path="/teacher/students/:studentId/learning" element={<TeacherSkillHistoryPage />} />
    <Route path="*" element={<LocationProbe />} />
  </Routes></MemoryRouter></QueryClientProvider>);
}

describe("TeacherSkillHistoryPage", () => {
  it("shows the latest assessment as the mastery, how it changed from the previous one, and the practice grouped by exercise", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Sắp thứ tự số trong phạm vi 10" })).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Tóm tắt kỹ năng" });
    expect(within(summary).getByText("Đang phát triển")).toBeInTheDocument();
    expect(within(summary).getByText("Kiểm tra gần nhất").nextElementSibling).toHaveTextContent("2/5");
    expect(within(summary).getByText("Luyện tập").nextElementSibling).toHaveTextContent("1 đúng");
    expect(within(summary).getByText("1 câu sai")).toBeInTheDocument();
    expect(within(summary).getByText("Câu đang sai").nextElementSibling).toHaveTextContent("1");

    const sessions = within(screen.getByRole("region", { name: "Các lần kiểm tra" })).getAllByRole("listitem");
    expect(within(sessions[0]).getByText("Gần nhất")).toBeInTheDocument();
    expect(within(sessions[0]).getByText("2/5 câu đúng")).toBeInTheDocument();
    expect(within(sessions[0]).getByText("▼ Giảm so với lần trước (4/5)")).toBeInTheDocument();
    expect(within(sessions[1]).getByText("Lần 1")).toBeInTheDocument();

    const practice = screen.getByRole("region", { name: "Luyện tập" });
    expect(within(practice).getByText("Sắp xếp các số")).toBeInTheDocument();
    expect(within(practice).getByText("2 lần làm")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Xem 1 câu đang sai/ })).toHaveAttribute("href", "/teacher/errors/students/42?lesson=4");
  });

  it("opens the answer of one assessment question and goes back to the page it came from", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Xem Câu 2 (sai)" }));
    expect(await screen.findByRole("dialog", { name: "Câu 2 của bài kiểm tra" })).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(10, 42, 903);
    expect(await screen.findByText("Số nào còn thiếu?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(await screen.findByLabelText("Đường dẫn hiện tại")).toHaveTextContent("/teacher/errors/students/42?lesson=4");
  });
});
