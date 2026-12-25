import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { TeacherCurrentError } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { TeacherSupportStudentPage } from "./TeacherSupportStudentPage";

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 1, classes: [], pendingApproval: false, setClassId: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  students: vi.fn(), currentErrors: vi.fn(), recommendations: vi.fn(), refreshRecommendations: vi.fn(),
  reviewRecommendationGroup: vi.fn(), attemptReview: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** One question this student currently has wrong (latest attempt wrong). */
const wrong = (exerciseId: number, exerciseTitle: string, over: Partial<TeacherCurrentError> = {}): TeacherCurrentError => ({
  studentId: 7, fullName: "Bích Ngọc", lessonId: 3, lessonCode: "L3", lessonTitle: "Đếm đối tượng trong phạm vi 10", skillCode: "NUM-01",
  skillName: "Đếm đối tượng trong phạm vi 10", exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle, attemptId: exerciseId * 10,
  context: "PRACTICE", attemptNumber: 2, observedAt: "2026-12-19T08:05:00Z", ...over,
});
const rec = (id: number, skillName: string, count: number, over: Record<string, unknown> = {}) => ({
  id, studentId: 7, studentName: "Bích Ngọc", skillCode: `S${id}`, skillName, type: "REVIEW", reason: "", wrongQuestionCount: count, masteryLevel: "DEVELOPING",
  evidenceObservedAt: null, suggestedExerciseId: id, suggestedExerciseTitle: `Ôn ${skillName}`, exerciseChoices: [], status: "PENDING", assignmentId: null, ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(teacherApi.students).mockResolvedValue([{ id: 7, fullName: "Bích Ngọc", username: "hs18" } as never]);
  vi.mocked(teacherApi.refreshRecommendations).mockResolvedValue({ created: 0 } as never);
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/teacher/errors/students/7"]}>
    <Routes><Route path="/teacher/errors/students/:studentId" element={<TeacherSupportStudentPage />} /></Routes>
  </MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportStudentPage", () => {
  it("shows one card per wrong question with where and when it happened, and opens the latest wrong answer on tap", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "Kéo đồ vật vào khay", { context: "ASSESSMENT" }), wrong(2, "Chạm đếm ngôi sao"),
      wrong(3, "Câu của bạn khác", { studentId: 99, fullName: "Bạn Khác" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    vi.mocked(teacherApi.attemptReview).mockResolvedValue({
      exerciseTitle: "Kéo đồ vật vào khay", question: { type: "TEXT", prompt: "Kéo 9 vật" }, answer: "10 vật", correctAnswer: "9 vật", correct: false, hints: [],
    } as never);

    renderPage();
    expect(await screen.findByRole("heading", { name: "Bích Ngọc" })).toBeInTheDocument();
    const card = await screen.findByRole("button", { name: "Xem Kéo đồ vật vào khay" });
    expect(within(card).getByText("Kiểm tra")).toBeInTheDocument();
    expect(within(card).getByText("Lần làm gần nhất 19/12 · lượt 2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem Câu của bạn khác" })).not.toBeInTheDocument();
    expect(screen.queryByText(/nhận diện|mã lỗi/i)).not.toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Tóm tắt" });
    expect(within(summary).getByText("câu đang sai").nextElementSibling).toHaveTextContent("2");
    fireEvent.click(card);
    expect(await screen.findByRole("dialog", { name: "Kéo đồ vật vào khay" })).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(1, 7, 10);
  });

  it("brings the suggestions up to date on open, suggests the biggest reviews first and filters the questions by lesson", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "Kéo đồ vật vào khay"), wrong(2, "Chạm đếm ngôi sao"),
      wrong(3, "Sắp xếp các số", { lessonId: 4, lessonTitle: "Sắp thứ tự số trong phạm vi 10", skillCode: "NUM-04" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(1, "Kỹ năng A", 2), rec(2, "Kỹ năng B", 5), rec(3, "Kỹ năng C", 3), rec(4, "Kỹ năng D", 4)] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [2], status: "ACCEPTED", assignmentId: 1 } as never);

    renderPage();
    expect(await screen.findByText("Sai nhiều ở:")).toBeInTheDocument();
    expect(teacherApi.refreshRecommendations).toHaveBeenCalledTimes(1);
    const reviews = screen.getByRole("region", { name: "Nên ôn ngay" });
    expect(within(reviews).getAllByRole("heading", { level: 3 }).map((item) => item.textContent)).toEqual(["Kỹ năng B", "Kỹ năng D", "Kỹ năng C"]);
    expect(within(reviews).getByText("Còn 5 câu đang sai")).toBeInTheDocument();
    fireEvent.click(within(reviews).getByRole("button", { name: "Xem thêm 1 đề xuất" }));
    expect(within(reviews).getAllByRole("heading", { level: 3 })).toHaveLength(4);
    fireEvent.click(within(reviews).getAllByRole("button", { name: /Giao ôn tập/ })[0]);
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [2], decision: "ACCEPTED" }, false));

    fireEvent.click(screen.getByRole("button", { name: /Sắp thứ tự số trong phạm vi 10/ }));
    expect(screen.queryByRole("button", { name: "Xem Kéo đồ vật vào khay" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem Sắp xếp các số" })).toBeInTheDocument();
  });

  it("says a review was already assigned instead of claiming there is no recommendation", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1, "Kéo đồ vật vào khay"), wrong(2, "Chạm đếm ngôi sao")]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      rec(9, "Đếm đối tượng trong phạm vi 10", 2, { status: "MODIFIED", assignmentId: 31, suggestedExerciseId: 5, suggestedExerciseTitle: "Chạm đếm ngôi sao" }),
    ] as never);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    expect(await within(reviews).findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(within(reviews).getByText("Đếm đối tượng trong phạm vi 10")).toBeInTheDocument();
    expect(within(reviews).getByRole("link", { name: "Xem ở Bài đã giao" })).toHaveAttribute("href", "/teacher/assignments");
    expect(within(reviews).queryByText(/Chưa có đề xuất/)).not.toBeInTheDocument();
  });

  it("says the student has no wrong question left once the latest answers are all correct", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    expect(await screen.findByText("Em không còn câu nào đang sai")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Hồ sơ học tập/ })).toHaveAttribute("href", "/teacher/students/7/learning");
  });
});
