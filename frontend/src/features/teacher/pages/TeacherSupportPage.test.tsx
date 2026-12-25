import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { TeacherCurrentError } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { TeacherSupportPage } from "./TeacherSupportPage";

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 1, classes: [{ id: 1, name: "Lớp 1A", studentCount: 4 }], pendingApproval: false, setClassId: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  currentErrors: vi.fn(), recommendations: vi.fn(), reviewRecommendationGroup: vi.fn(), curriculum: vi.fn(), studentLearning: vi.fn(), contentPreview: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

let nextAttempt = 100;
/** One question a student currently has wrong (latest attempt wrong). */
const wrong = (studentId: number, fullName: string, exerciseId: number, exerciseTitle: string, over: Partial<TeacherCurrentError> = {}): TeacherCurrentError => ({
  studentId, fullName, lessonId: 7, lessonCode: "L7", lessonTitle: "Sắp thứ tự số", skillCode: "NUM-04", skillName: "Sắp thứ tự",
  exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle, attemptId: nextAttempt++, context: "PRACTICE", attemptNumber: 1,
  observedAt: "2026-12-19T08:05:00Z", ...over,
});
/** The suggestion the server derives from one wrong question. */
const suggestion = (error: TeacherCurrentError, over: Record<string, unknown> = {}) => ({
  id: null, studentId: error.studentId, studentName: error.fullName, skillCode: error.skillCode, skillName: error.skillName, lessonId: error.lessonId,
  lessonTitle: error.lessonTitle, context: error.context, exerciseId: error.exerciseId, exerciseTitle: error.exerciseTitle, attemptId: error.attemptId,
  observedAt: error.observedAt, masteryLevel: "DEVELOPING", suggestedExerciseId: error.exerciseId, suggestedExerciseTitle: error.exerciseTitle, status: "PENDING", assignedExerciseId: null, assignedExerciseTitle: null, assignmentId: null,
  exerciseChoices: [{ id: error.exerciseId, title: error.exerciseTitle }, { id: 90, title: "Bài ôn khác" }], ...over,
});
const skill = (over: Record<string, unknown> = {}) => ({
  skillCode: "NUM-04", skillName: "Sắp thứ tự", masteryLevel: "DEVELOPING", practiceAttempts: 7, practiceCorrect: 5, practiceHintUses: 0,
  completedAssessments: 1, latestAssessmentCorrect: 2, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-18T08:00:00Z", evidenceStatus: "OK",
  suggestedAction: "", explanation: "", practiceAiSupportUses: 0, ...over,
});

function renderPage(path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(teacherApi.curriculum).mockResolvedValue([
    { id: 6, code: "L6", title: "Đọc số", subjectName: "Toán", topicName: "Các số từ 0 đến 10" },
    { id: 7, code: "L7", title: "Sắp thứ tự số", subjectName: "Toán", topicName: "Các số từ 0 đến 10" },
    { id: 8, code: "L8", title: "Điền số vào chỗ trống", subjectName: "Toán", topicName: "Các số từ 11 đến 20" },
  ]);
  vi.mocked(teacherApi.studentLearning).mockImplementation(async (studentId: number) => ({ studentId, skills: [skill()] }) as never);
  vi.mocked(teacherApi.contentPreview).mockResolvedValue({ questions: [{ question: { type: "FILL_BLANK", numberSequence: [1, null, 3] } }] } as never);
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><TeacherSupportPage /></MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportPage", () => {
  it("groups wrong questions by lesson, shows each student's mastery, and assigns the review of every wrong question to the group", async () => {
    const errors = [wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(1, "An Nhiên", 22, "Điền số còn thiếu"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue(errors.map((item) => suggestion(item)) as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "ACCEPTED", reviewed: 3, assignmentIds: [5, 6] } as never);

    renderPage();
    expect(await screen.findByText("⚠ 2 em cần giúp")).toBeInTheDocument();
    // The class-wide sum of wrong questions means nothing, so the lesson card only counts the students.
    expect(screen.queryByText("3 câu đang sai")).not.toBeInTheDocument();
    expect(screen.getByText("2 em · 1 bài")).toBeInTheDocument();
    expect(screen.getByText(/Nhiều em sai nhất:/)).toHaveTextContent("Nhiều em sai nhất: Sắp xếp các số (2 em)");
    expect(screen.queryByText(/nhận diện|mã lỗi|lặp lại/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Xem nhóm/ }));
    expect(await screen.findByRole("checkbox", { name: "Chọn An Nhiên" })).toBeChecked();
    expect(screen.queryByText(/Câu sai:/)).not.toBeInTheDocument();
    const row = screen.getByRole("checkbox", { name: "Chọn An Nhiên" }).closest("li") as HTMLElement;
    expect(await within(row).findByText("Đang phát triển")).toBeInTheDocument();
    expect(within(row).getByLabelText("Mức thành thạo")).toHaveTextContent("Kiểm tra gần nhất2 đúng · 3 sai");
    expect(within(row).getByLabelText("Mức thành thạo")).toHaveTextContent("Luyện tập5 đúng · 2 sai");
    expect(within(row).getByText("2 câu nên ôn")).toBeInTheDocument();
    expect(screen.getByText(/Đã chọn/)).toHaveTextContent("Đã chọn 3 câu ôn · 2 em");

    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledTimes(1));
    const [classId, body, confirmed] = vi.mocked(teacherApi.reviewRecommendationGroup).mock.calls[0];
    expect([classId, confirmed, body.decision]).toEqual([1, false, "ACCEPTED"]);
    expect(body.items.map((item) => `${item.studentId}:${item.exerciseId}`).sort()).toEqual(["1:21", "1:22", "2:21"]);
  });

  it("puts each lesson under the topic it belongs to", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"),
      wrong(2, "Bảo Anh", 31, "Điền số", { lessonId: 8, lessonTitle: "Điền số vào chỗ trống", skillCode: "NUM-05" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    const first = await screen.findByRole("region", { name: "Các số từ 0 đến 10" });
    const second = screen.getByRole("region", { name: "Các số từ 11 đến 20" });
    expect(within(first).getByRole("heading", { name: /Sắp thứ tự số/, level: 2 })).toBeInTheDocument();
    expect(within(first).queryByText("Điền số vào chỗ trống")).not.toBeInTheDocument();
    expect(within(second).getByText("Điền số vào chỗ trống")).toBeInTheDocument();
    expect(within(first).getByText("1 bài có em cần giúp")).toBeInTheDocument();
  });

  it("counts every student with a wrong question, even one wrong answer, and tells a student without a suggestion", async () => {
    const errors = [
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số"),
      wrong(3, "Chi Mai", 31, "Điền số", { lessonId: 8, lessonTitle: "Điền số vào chỗ trống", skillCode: "NUM-05" }),
    ];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([suggestion(errors[0])] as never);

    renderPage();
    expect(await screen.findByText("3 em · 2 bài")).toBeInTheDocument();
    expect(screen.getByText("⚠ 2 em cần giúp")).toBeInTheDocument();
    expect(screen.getByText("⚠ 1 em cần giúp")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Xem nhóm/ })[0]);
    expect(await screen.findByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
    expect(screen.getByText("Chưa có đề xuất")).toBeInTheDocument();
  });

  it("switches to a by-student view and opens one student's page", async () => {
    const errors = [
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số"),
      wrong(1, "An Nhiên", 31, "Điền số", { lessonId: 8, lessonTitle: "Điền số vào chỗ trống", skillCode: "NUM-05" }),
    ];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([suggestion(errors[0]), suggestion(errors[2])] as never);

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Theo học sinh/ }));
    const cards = await screen.findAllByRole("link", { name: /Xem em này/ });
    expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/teacher/errors/students/1", "/teacher/errors/students/2"]);
    expect(within(cards[0]).getByText("2 bài cần ôn")).toBeInTheDocument();
    expect(within(cards[0]).getByText("2 câu đang sai")).toBeInTheDocument();
    expect(within(cards[0]).getByText("2 câu nên ôn")).toBeInTheDocument();
  });

  it("lets the teacher pick one shared exercise from pictures and shows who already got a review", async () => {
    const errors = [wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      suggestion(errors[0]),
      suggestion(errors[1], { id: 12, status: "ACCEPTED", assignmentId: 4, assignedExerciseId: 21, exerciseChoices: [] }),
    ] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "MODIFIED", reviewed: 1, assignmentIds: [6] } as never);

    renderPage("/?lesson=7");
    expect(await screen.findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Bài ôn: theo gợi ý riêng của từng em/ }));
    const picker = await screen.findByRole("dialog", { name: "Chọn bài ôn" });
    fireEvent.click(within(picker).getByRole("button", { name: /Bài ôn khác/ }));
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1,
      { items: [{ studentId: 1, exerciseId: 21, attemptId: errors[0].attemptId }], decision: "MODIFIED", exerciseId: 90 }, false));
  });

  it("shows the class as fine when no question is currently wrong", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    expect(await screen.findByText("Cả lớp đang ổn")).toBeInTheDocument();
    expect(screen.getByText("Chưa có câu nào đang sai ở lần làm gần nhất.")).toBeInTheDocument();
  });

  it("updates on demand by reading the latest answers again and reports it", async () => {
    const errors = [wrong(1, "An Nhiên", 21, "Sắp xếp các số")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([suggestion(errors[0])] as never);

    renderPage();
    await screen.findByText("⚠ 1 em cần giúp");
    expect(teacherApi.currentErrors).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: /Cập nhật/ }));
    expect(await screen.findByText("Đã cập nhật từ bài làm mới nhất.")).toBeInTheDocument();
    expect(teacherApi.currentErrors).toHaveBeenCalledTimes(2);
    expect(teacherApi.recommendations).toHaveBeenCalledTimes(2);
  });
});
