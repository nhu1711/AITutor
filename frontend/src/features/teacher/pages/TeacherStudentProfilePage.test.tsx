import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { teacherApi } from "../api/teacherApi";
import { TeacherStudentProfilePage } from "./TeacherStudentProfilePage";

vi.mock("./useTeacherProfileData", () => ({
  useTeacherProfileData: () => ({ classId: 10, profile: { id: 42, username: "" }, studentProfileApi: {
    account: async () => ({ fullName: "Bé An", classroom: "Lớp 1A", teacherName: "Cô Lan", classrooms: [] }),
    skills: async () => [],
    history: async () => ({ items: [{ kind: "ASSESSMENT", id: 7, title: "Kiểm tra đếm số", lessonTitle: "Đếm số", skillCode: "NUM-01", completedAt: "2026-12-21T00:00:00Z", correctCount: 4, totalCount: 5 }], hasMore: false }),
    assessment: async () => ({ title: "Kiểm tra đếm số", lessonTitle: "Đếm số", skillName: "Đếm số", completedAt: "2026-12-21T00:00:00Z", correctCount: 4, totalCount: 5, recordedMastery: "MASTERED", snapshotAvailable: true }),
  } }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: { students: vi.fn(), studentLearning: vi.fn(), content: vi.fn(), currentErrors: vi.fn() } }));
vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 10, classes: [{ id: 10, name: "Lớp 1A" }], pendingApproval: false, setClassId: vi.fn() }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const skill = (skillCode: string, skillName: string, over: Record<string, unknown> = {}) => ({
  skillCode, skillName, masteryLevel: "NOT_STARTED", practiceAttempts: 0, practiceCorrect: 0, practiceHintUses: 0, completedAssessments: 0,
  latestAssessmentCorrect: null, latestAssessmentTotal: null, latestAssessedAt: null, evidenceStatus: "NONE", suggestedAction: "NONE", explanation: "", practiceAiSupportUses: 0, ...over,
});
const wrong = (exerciseId: number, studentId = 42) => ({
  studentId, fullName: "Bé An", lessonId: 4, lessonCode: "L4", lessonTitle: "Sắp thứ tự số", skillCode: "NUM-04", skillName: "Sắp thứ tự số",
  exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle: `Câu ${exerciseId}`, attemptId: exerciseId * 10, context: "PRACTICE" as const, attemptNumber: 1, observedAt: "2026-12-13T09:00:00Z",
});

function renderPage(entry: string | { pathname: string; search?: string; state?: unknown } = "/teacher/students/42/learning") {
  vi.mocked(teacherApi.students).mockResolvedValue([{ id: 42, username: "be_an", fullName: "Bé An", gradeId: 1 }]);
  vi.mocked(teacherApi.studentLearning).mockResolvedValue({ studentId: 42, skills: [
    skill("NUM-01", "Đếm số (NUM-01)", { masteryLevel: "MASTERED", practiceAttempts: 4, practiceCorrect: 4, completedAssessments: 1, latestAssessmentCorrect: 5, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-10T09:58:35Z" }),
    skill("NUM-04", "Sắp thứ tự số (NUM-04)", { masteryLevel: "DEVELOPING", practiceAttempts: 8, practiceCorrect: 5, completedAssessments: 1, latestAssessmentCorrect: 2, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-13T09:58:35Z" }),
    skill("NUM-07", "Viết/chọn trong phạm vi 20 (NUM-07)"),
  ] });
  vi.mocked(teacherApi.content).mockResolvedValue([
    { skillCode: "NUM-01", topicName: "Các số từ 0 đến 10" }, { skillCode: "NUM-04", topicName: "Các số từ 0 đến 10" }, { skillCode: "NUM-07", topicName: "Các số từ 11 đến 20" },
  ] as never);
  vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1), wrong(2), wrong(3, 99)]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/teacher/students/:studentId/learning" element={<TeacherStudentProfilePage />} />
    <Route path="*" element={<p>Trang khác</p>} />
  </Routes></MemoryRouter></QueryClientProvider>);
}

describe("TeacherStudentProfilePage", () => {
  it("puts mastery (latest assessment) next to the questions that are wrong now, by topic", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Bé An" })).toBeInTheDocument();
    expect(screen.getByText("Lớp 1A")).toBeInTheDocument();
    const summary = await screen.findByRole("region", { name: "Tóm tắt" });
    expect(within(summary).getByText("kỹ năng đã thành thạo").previousElementSibling).toHaveTextContent("1/2");
    expect(within(summary).getByText("kỹ năng cần ôn thêm").previousElementSibling).toHaveTextContent("1");
    expect(within(summary).getByText("câu đang sai").previousElementSibling).toHaveTextContent("2");
    // How many "lượt" were made says nothing to a teacher, so there is no such tile; practice is shown as right/wrong per skill.
    expect(within(summary).queryByText("luyện tập làm đúng")).not.toBeInTheDocument();

    const topic = screen.getByRole("region", { name: "Các số từ 0 đến 10" });
    expect(within(topic).getByText("1/2 thành thạo")).toBeInTheDocument();
    const [first, second] = within(topic).getAllByRole("listitem");
    expect(within(first).getByText("Đã thành thạo")).toBeInTheDocument();
    expect(within(first).getByText("5/5")).toBeInTheDocument();
    expect(within(first).getByText("Luyện tập: 4 đúng · 0 sai")).toBeInTheDocument();
    expect(within(second).getByText("Luyện tập: 5 đúng · 3 sai")).toBeInTheDocument();
    expect(within(second).getByText("Đang phát triển")).toBeInTheDocument();
    expect(within(second).getByText("2/5")).toBeInTheDocument();
    expect(within(second).getByRole("link", { name: "⚠ 2 câu đang sai" })).toHaveAttribute("href", "/teacher/errors/students/42?lesson=4");
    expect(within(second).getByRole("link", { name: "Sắp thứ tự số" })).toHaveAttribute("href", "/teacher/students/42/learning?skill=NUM-04");
    expect(screen.getByRole("link", { name: "2 câu đang sai" })).toHaveAttribute("href", "/teacher/errors/students/42");
    // Skills the student has not touched yet stay out of the way until asked for.
    expect(screen.queryByText("Viết/chọn trong phạm vi 20")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tất cả/ }));
    expect(screen.getByText("Viết/chọn trong phạm vi 20")).toBeInTheDocument();
    expect(screen.getByText("Chưa học")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Có câu đang sai/ }));
    expect(screen.queryByText("Đếm số")).not.toBeInTheDocument();
    expect(screen.getByText("Sắp thứ tự số")).toBeInTheDocument();
  });

  it("shows the list of attempts in 'Lịch sử làm bài' and links an assessment to its skill history", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Lịch sử làm bài" }));
    fireEvent.click(await screen.findByRole("button", { name: /Kiểm tra đếm số/ }));
    expect(await screen.findByRole("link", { name: "Xem câu trả lời trực quan" })).toHaveAttribute("href", "/teacher/students/42/learning?skill=NUM-01");
  });

  it("goes back to the page the teacher came from", async () => {
    renderPage({ pathname: "/teacher/students/42/learning", state: { from: "/teacher/errors/students/42" } });
    fireEvent.click(await screen.findByRole("button", { name: "Quay lại" }));
    expect(await screen.findByText("Trang khác")).toBeInTheDocument();
  });
});
