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
  currentErrors: vi.fn(), recommendations: vi.fn(), refreshRecommendations: vi.fn(), reviewRecommendationGroup: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

let nextAttempt = 100;
/** One question a student currently has wrong (latest attempt wrong). */
const wrong = (studentId: number, fullName: string, exerciseId: number, exerciseTitle: string, over: Partial<TeacherCurrentError> = {}): TeacherCurrentError => ({
  studentId, fullName, lessonId: 7, lessonCode: "L7", lessonTitle: "Sắp thứ tự số", skillCode: "NUM-04", skillName: "Sắp thứ tự",
  exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle, attemptId: nextAttempt++, context: "PRACTICE", attemptNumber: 1,
  observedAt: "2026-12-19T08:05:00Z", ...over,
});
const rec = (id: number, studentId: number, studentName: string, over: Record<string, unknown> = {}) => ({
  id, studentId, studentName, skillCode: "NUM-04", skillName: "Sắp thứ tự", type: "REVIEW", reason: "", wrongQuestionCount: 2,
  masteryLevel: "DEVELOPING", evidenceObservedAt: null, suggestedExerciseId: 9, suggestedExerciseTitle: "Sắp thứ tự (bộ 2)",
  exerciseChoices: [], status: "PENDING", assignmentId: null, ...over,
});

function renderPage(path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(teacherApi.refreshRecommendations).mockResolvedValue({ created: 0 } as never);
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><TeacherSupportPage /></MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportPage", () => {
  it("brings the suggestions up to date once when it opens, then groups wrong questions by lesson and assigns one review to the group", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(1, "An Nhiên", 22, "Điền số còn thiếu"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số"),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên"), rec(12, 2, "Bảo Anh")] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [11, 12], status: "ACCEPTED", assignmentId: 5 } as never);

    renderPage();
    expect(await screen.findByText("⚠ 2 em cần giúp")).toBeInTheDocument();
    expect(teacherApi.refreshRecommendations).toHaveBeenCalledTimes(1);
    expect(teacherApi.refreshRecommendations).toHaveBeenCalledWith(1);
    expect(screen.getByText("3 câu đang sai")).toBeInTheDocument();
    expect(screen.getByText("2 em · 1 bài")).toBeInTheDocument();
    expect(screen.getByText(/Nhiều em sai nhất:/)).toHaveTextContent("Nhiều em sai nhất: Sắp xếp các số (2 em)");
    expect(screen.queryByText(/nhận diện|mã lỗi|lặp lại/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Xem nhóm/ }));
    expect(await screen.findByRole("checkbox", { name: "Chọn An Nhiên" })).toBeChecked();
    expect(screen.getByText("Câu sai: Sắp xếp các số · Điền số còn thiếu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [11, 12], decision: "ACCEPTED" }, false));
  });

  it("counts every student with a wrong question, even one wrong answer, and tells a student without a suggestion", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số"),
      wrong(3, "Chi Mai", 31, "Điền số", { lessonId: 8, lessonTitle: "Điền số vào chỗ trống", skillCode: "NUM-05" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên")] as never);

    renderPage();
    expect(await screen.findByText("3 em · 2 bài")).toBeInTheDocument();
    expect(screen.getByText("⚠ 2 em cần giúp")).toBeInTheDocument();
    expect(screen.getByText("⚠ 1 em cần giúp")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Xem nhóm/ })[0]);
    expect(await screen.findByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
    expect(screen.getByText("Chưa có đề xuất")).toBeInTheDocument();
  });

  it("switches to a by-student view and opens one student's page", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số"),
      wrong(1, "An Nhiên", 31, "Điền số", { lessonId: 8, lessonTitle: "Điền số vào chỗ trống", skillCode: "NUM-05" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên")] as never);

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Theo học sinh/ }));
    const cards = await screen.findAllByRole("link", { name: /Xem em này/ });
    expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/teacher/errors/students/1", "/teacher/errors/students/2"]);
    expect(within(cards[0]).getByText("2 bài cần ôn")).toBeInTheDocument();
    expect(within(cards[0]).getByText("2 câu đang sai")).toBeInTheDocument();
    expect(within(cards[0]).getByText("1 đề xuất ôn tập")).toBeInTheDocument();
  });

  it("lets the teacher swap the review exercise and shows who already got one", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 21, "Sắp xếp các số")]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      rec(11, 1, "An Nhiên", { exerciseChoices: [{ id: 9, title: "Sắp thứ tự (bộ 2)" }, { id: 10, title: "Sắp thứ tự (bộ 3)" }] }),
      rec(12, 2, "Bảo Anh", { status: "ACCEPTED", assignmentId: 4 }),
    ] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [11], status: "MODIFIED", assignmentId: 6 } as never);

    renderPage("/?lesson=7");
    expect(await screen.findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox", { name: "Bài ôn tập" }), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [11], decision: "MODIFIED", exerciseId: 10 }, false));
  });

  it("lets each student redo their own wrong question unless the teacher picks one shared exercise", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1, "An Nhiên", 21, "Sắp xếp các số"), wrong(2, "Bảo Anh", 22, "Điền số còn thiếu")]);
    const choices = [{ id: 21, title: "Sắp xếp các số" }, { id: 22, title: "Điền số còn thiếu" }, { id: 23, title: "Sắp thứ tự (bộ 3)" }];
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      rec(11, 1, "An Nhiên", { suggestedExerciseId: 21, suggestedExerciseTitle: "Sắp xếp các số", exerciseChoices: choices }),
      rec(12, 2, "Bảo Anh", { suggestedExerciseId: 22, suggestedExerciseTitle: "Điền số còn thiếu", exerciseChoices: choices }),
    ] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [11, 12], status: "ACCEPTED", assignmentId: 8 } as never);

    renderPage("/?lesson=7");
    const select = await screen.findByRole("combobox", { name: "Bài ôn tập" });
    expect(select).toHaveValue("");
    expect(within(select).getByRole("option", { name: "Mỗi em làm lại câu đã sai" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [11, 12], decision: "ACCEPTED" }, false));
  });

  it("shows the class as fine when no question is currently wrong", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    expect(await screen.findByText("Cả lớp đang ổn")).toBeInTheDocument();
    expect(screen.getByText("Chưa có câu nào đang sai ở lần làm gần nhất.")).toBeInTheDocument();
  });

  it("updates on demand and reports it", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1, "An Nhiên", 21, "Sắp xếp các số")]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên")] as never);

    renderPage();
    await screen.findByText("⚠ 1 em cần giúp");
    await waitFor(() => expect(teacherApi.refreshRecommendations).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /Cập nhật/ }));
    expect(await screen.findByText("Đã cập nhật từ bài làm mới nhất.")).toBeInTheDocument();
    expect(teacherApi.refreshRecommendations).toHaveBeenCalledTimes(2);
  });
});
