import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherStudentEvidencePage } from "./TeacherStudentLearningPage";

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  account: vi.fn().mockResolvedValue({ fullName: "Cô Demo Lan" }), students: vi.fn(), studentLearning: vi.fn(), content: vi.fn(), skillHistory: vi.fn(), attemptReview: vi.fn(),
} }));

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({
    classId: 10,
    setClassId: vi.fn(),
    classes: [{ id: 10, name: "Lớp 1A", classCode: "L1A", gradeId: 1, schoolYear: "2026-2027", studentCount: 1 }],
    classesLoading: false,
    classesError: null,
    pendingApproval: false,
  }),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="Đường dẫn hiện tại">{`${location.pathname}${location.search}`}</output>;
}

describe("TeacherStudentLearningPage", () => {
  it("shows the visual answer and AI hint, then returns to the page it came from", async () => {
    vi.mocked(teacherApi.students).mockResolvedValue([
      { id: 42, username: "be_an", fullName: "Bé An", gradeId: 1 },
    ]);
    vi.mocked(teacherApi.studentLearning).mockResolvedValue({ studentId: 42, skills: [{
      skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10 (NUM-01)", masteryLevel: "DEVELOPING",
      practiceAttempts: 2, practiceCorrect: 1, practiceHintUses: 1, completedAssessments: 1,
      latestAssessmentCorrect: 3, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-18T10:00:00Z",
      evidenceStatus: "NONE", suggestedAction: "NONE", explanation: "Đang tiến bộ", practiceAiSupportUses: 1,
    }, {
      skillCode: "NUM-02", skillName: "Đọc số từ 0 đến 10 (NUM-02)", masteryLevel: "NEARLY_MASTERED",
      practiceAttempts: 1, practiceCorrect: 1, practiceHintUses: 0, completedAssessments: 0,
      latestAssessmentCorrect: null, latestAssessmentTotal: null, latestAssessedAt: null,
      evidenceStatus: "NONE", suggestedAction: "NONE", explanation: "", practiceAiSupportUses: 0,
    }] });
    vi.mocked(teacherApi.content).mockResolvedValue([{
      id: 201, kind: "EXERCISE", code: "EX-N01-01", title: "Bài đếm quả táo", gradeId: 1,
      topicName: "Các số từ 0 đến 10", skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10",
    }, {
      id: 202, kind: "EXERCISE", code: "EX-N02-01", title: "Đọc số", gradeId: 1,
      topicName: "Các số từ 0 đến 10", skillCode: "NUM-02", skillName: "Đọc số từ 0 đến 10",
    }]);
    const countedHistory = {
      studentId: 42, skillCode: "NUM-01", practice: [{
        attemptId: 901, exerciseCode: "EX-N01-01", exerciseVersion: 1, context: "PRACTICE", attemptNumber: 2,
        correct: false, hintCount: 1, startedAt: "2026-12-18T09:59:00Z", submittedAt: "2026-12-18T10:00:00Z",
        elapsedMs: 60_000, aiSupportCount: 1,
      }], assessments: [], evidencedErrors: [],
    };
    vi.mocked(teacherApi.skillHistory).mockImplementation(async (_studentId, skillCode) => skillCode === "NUM-01"
      ? countedHistory
      : { studentId: 42, skillCode, practice: [], assessments: [], evidencedErrors: [] });
    vi.mocked(teacherApi.attemptReview).mockResolvedValue({
      attemptId: 901, studentId: 42, exerciseTitle: "Bài đếm quả táo", context: "PRACTICE", attemptNumber: 2,
      correct: false, submittedAt: "2026-12-18T10:00:00Z",
      question: { type: "MULTIPLE_CHOICE", instruction: "Có mấy quả táo?", options: [{ id: "a", label: "3" }, { id: "b", label: "4" }] },
      answer: { type: "MULTIPLE_CHOICE", optionId: "a" },
      correctAnswer: { type: "MULTIPLE_CHOICE", optionId: "b" },
      hints: [{ source: "AI", content: "Đếm từng quả một nhé.", requestedAt: "2026-12-18T09:59:30Z" }],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[{
      pathname: "/teacher/students/42/learning",
      search: "?skill=NUM-01",
      state: { from: "/teacher/assignments?kind=PRACTICE" },
    }]}><Routes>
      <Route path="/teacher/students/:studentId/learning" element={<TeacherStudentEvidencePage/>}/>
      <Route path="*" element={<LocationProbe/>}/>
    </Routes></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: "Bé An" })).toBeInTheDocument();
    expect(await screen.findByText("Các số từ 0 đến 10", { selector: ".tc-learning-history-heading p" })).toBeInTheDocument();
    expect(await screen.findByText("Bài đếm quả táo · luyện tập · lượt 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tiến độ học tập" }));
    expect(await screen.findByRole("heading", { level: 3, name: "Đếm đối tượng trong phạm vi 10" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kết quả bài làm" }));
    expect(teacherApi.attemptReview).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("combobox", { name: "Lọc hồ sơ theo kỹ năng" }), { target: { value: "ALL" } });
    await waitFor(() => expect(teacherApi.skillHistory).toHaveBeenCalledWith(42, "NUM-02"));
    fireEvent.click(screen.getByRole("button", { name: "Tiến độ học tập" }));
    expect(await screen.findByRole("heading", { level: 3, name: "2 kỹ năng trong chủ đề" })).toBeInTheDocument();
    expect(screen.getByText("Chưa có bài kiểm tra hoàn tất")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Kết quả bài làm" }));

    fireEvent.click(screen.getByText("Bài đếm quả táo · luyện tập · lượt 2"));
    expect(await screen.findByText("Có mấy quả táo?")).toBeInTheDocument();
    expect(screen.getByText("Học sinh đã trả lời")).toBeInTheDocument();
    expect(screen.getByText("Đáp án")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Gợi ý đã xem (1)"));
    expect(await screen.findByText("Đếm từng quả một nhé.")).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(10, 42, 901);

    fireEvent.click(screen.getByRole("button", { name: "Quay lại" }));
    await waitFor(() => expect(screen.getByLabelText("Đường dẫn hiện tại")).toHaveTextContent("/teacher/assignments?kind=PRACTICE"));
  });
});
