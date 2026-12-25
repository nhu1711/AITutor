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
  students: vi.fn(), currentErrors: vi.fn(), recommendations: vi.fn(), reviewRecommendationGroup: vi.fn(), attemptReview: vi.fn(), contentPreview: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** One question this student currently has wrong (latest attempt wrong). */
const wrong = (exerciseId: number, exerciseTitle: string, over: Partial<TeacherCurrentError> = {}): TeacherCurrentError => ({
  studentId: 7, fullName: "Bích Ngọc", lessonId: 3, lessonCode: "L3", lessonTitle: "Đếm đối tượng trong phạm vi 10", skillCode: "NUM-01",
  skillName: "Đếm đối tượng trong phạm vi 10", exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle, attemptId: exerciseId * 10,
  context: "PRACTICE", attemptNumber: 2, observedAt: "2026-12-19T08:05:00Z", ...over,
});
/** The suggestion the server derives from one wrong question. */
const suggestion = (error: TeacherCurrentError, over: Record<string, unknown> = {}) => ({
  id: null, studentId: error.studentId, studentName: error.fullName, skillCode: error.skillCode, skillName: error.skillName, lessonId: error.lessonId,
  lessonTitle: error.lessonTitle, context: error.context, exerciseId: error.exerciseId, exerciseTitle: error.exerciseTitle, attemptId: error.attemptId,
  observedAt: error.observedAt, masteryLevel: "DEVELOPING", suggestedExerciseId: error.exerciseId, suggestedExerciseTitle: error.exerciseTitle, status: "PENDING", assignedExerciseId: null, assignedExerciseTitle: null, assignmentId: null,
  exerciseChoices: [{ id: error.exerciseId, title: error.exerciseTitle }, { id: 90, title: "Đếm bài khác" }], ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(teacherApi.students).mockResolvedValue([{ id: 7, fullName: "Bích Ngọc", username: "hs18" } as never]);
  vi.mocked(teacherApi.contentPreview).mockResolvedValue({ questions: [{ question: { type: "FILL_BLANK", numberSequence: [1, null, 3] } }] } as never);
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/teacher/errors/students/7"]}>
    <Routes><Route path="/teacher/errors/students/:studentId" element={<TeacherSupportStudentPage />} /></Routes>
  </MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportStudentPage", () => {
  it("splits the wrong questions into practice and test blocks, hides codes and attempt numbers, and opens the latest wrong answer on tap", async () => {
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
    const test = await screen.findByRole("region", { name: "Làm sai khi kiểm tra" });
    const practice = screen.getByRole("region", { name: "Làm sai khi luyện tập" });
    const card = within(test).getByRole("button", { name: "Xem Kéo đồ vật vào khay" });
    expect(within(practice).getByRole("button", { name: "Xem Chạm đếm ngôi sao" })).toBeInTheDocument();
    expect(within(test).queryByRole("button", { name: "Xem Chạm đếm ngôi sao" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xem Câu của bạn khác" })).not.toBeInTheDocument();
    expect(screen.queryByText(/EX-\d|lượt|Lượt|nhận diện|mã lỗi/)).not.toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Tóm tắt" });
    expect(within(summary).getByText("câu đang sai").nextElementSibling).toHaveTextContent("2");
    fireEvent.click(card);
    expect(await screen.findByRole("dialog", { name: "Kéo đồ vật vào khay" })).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(1, 7, 10);
    expect(screen.queryByText(/EX-\d|Lượt/)).not.toBeInTheDocument();
  });

  it("suggests one review per wrong question and gives all of them in one step", async () => {
    const errors = [
      wrong(1, "Kéo đồ vật vào khay", { context: "ASSESSMENT" }), wrong(2, "Chạm đếm ngôi sao", { context: "ASSESSMENT" }), wrong(3, "Điền số", { context: "ASSESSMENT" }),
      wrong(4, "Chạm đếm táo"), wrong(5, "Kéo quả cam"), wrong(6, "Đếm bông hoa"),
    ];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue(errors.map((item) => suggestion(item)) as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "ACCEPTED", reviewed: 6, assignmentIds: [4] } as never);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    expect(await within(reviews).findAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(within(reviews).getAllByText(/Sai khi kiểm tra/)).toHaveLength(3);
    expect(within(reviews).getAllByText(/Sai khi luyện tập/)).toHaveLength(3);
    expect(within(reviews).getByText(/Đã chọn/)).toHaveTextContent("Đã chọn 6 câu ôn · 1 em");
    fireEvent.click(within(reviews).getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledTimes(1));
    const [classId, body, confirmed] = vi.mocked(teacherApi.reviewRecommendationGroup).mock.calls[0];
    expect(classId).toBe(1);
    expect(confirmed).toBe(false);
    expect(body.decision).toBe("ACCEPTED");
    expect(body.items.map((item) => item.exerciseId).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(body.items.every((item) => item.studentId === 7 && item.assignExerciseId === undefined)).toBe(true);
    expect(body.items.find((item) => item.exerciseId === 4)?.attemptId).toBe(40);
  });

  it("leaves out the questions the teacher unticks and lets them pick another exercise from pictures", async () => {
    const errors = [wrong(1, "Kéo đồ vật vào khay"), wrong(2, "Chạm đếm ngôi sao")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue(errors.map((item) => suggestion(item)) as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "MODIFIED", reviewed: 1, assignmentIds: [5] } as never);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    fireEvent.click(await within(reviews).findByRole("checkbox", { name: "Chọn Chạm đếm ngôi sao" }));
    expect(within(reviews).getByText(/Đã chọn/)).toHaveTextContent("Đã chọn 1 câu ôn");

    const card = within(reviews).getByRole("checkbox", { name: "Chọn Kéo đồ vật vào khay" }).closest("article") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: /Đổi bài ôn/ }));
    const picker = await screen.findByRole("dialog", { name: "Chọn bài ôn" });
    expect(within(picker).getByText("Câu em làm sai")).toBeInTheDocument();
    fireEvent.click(within(picker).getByRole("button", { name: /Đếm bài khác/ }));
    expect(screen.queryByRole("dialog", { name: "Chọn bài ôn" })).not.toBeInTheDocument();
    expect(within(reviews).getByText("Bạn đã đổi bài gợi ý")).toBeInTheDocument();

    fireEvent.click(within(reviews).getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1,
      { items: [{ studentId: 7, exerciseId: 1, attemptId: 10, assignExerciseId: 90 }], decision: "MODIFIED" }, false));
  });

  it("suggests a practice exercise for a wrong test question, which cannot be given as practice itself", async () => {
    const errors = [wrong(74, "Điền số còn thiếu", { context: "ASSESSMENT" })];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      suggestion(errors[0], { suggestedExerciseId: 8, suggestedExerciseTitle: "Điền số (luyện tập)", exerciseChoices: [{ id: 8, title: "Điền số (luyện tập)" }, { id: 9, title: "Đếm tiếp" }] }),
    ] as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "ACCEPTED", reviewed: 1, assignmentIds: [3] } as never);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    expect(await within(reviews).findByRole("heading", { level: 3, name: "Điền số (luyện tập)" })).toBeInTheDocument();
    expect(within(reviews).getByText(/Câu em sai:/)).toHaveTextContent("Câu em sai: Điền số còn thiếu");
    await waitFor(() => expect(teacherApi.contentPreview).toHaveBeenCalledWith(1, 8, "EXERCISE"));
    fireEvent.click(within(reviews).getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1,
      { items: [{ studentId: 7, exerciseId: 74, attemptId: 740 }], decision: "ACCEPTED" }, false));
  });

  it("skips the suggestions the teacher does not want", async () => {
    const errors = [wrong(1, "Kéo đồ vật vào khay")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue(errors.map((item) => suggestion(item)) as never);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ status: "REJECTED", reviewed: 1, assignmentIds: [] } as never);

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Bỏ qua" }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1,
      { items: [{ studentId: 7, exerciseId: 1, attemptId: 10 }], decision: "REJECTED" }, false));
    expect(await screen.findByText("Đã bỏ qua đề xuất.")).toBeInTheDocument();
  });

  it("filters the questions by lesson", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([
      wrong(1, "Kéo đồ vật vào khay"), wrong(2, "Chạm đếm ngôi sao"),
      wrong(3, "Sắp xếp các số", { lessonId: 4, lessonTitle: "Sắp thứ tự số trong phạm vi 10", skillCode: "NUM-04" }),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    expect(await screen.findByText("Sai nhiều ở:")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Sắp thứ tự số trong phạm vi 10/ }));
    expect(screen.queryByRole("button", { name: "Xem Kéo đồ vật vào khay" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem Sắp xếp các số" })).toBeInTheDocument();
  });

  it("says a review was already given and flags the wrong question it was given for", async () => {
    const errors = [wrong(1, "Kéo đồ vật vào khay"), wrong(2, "Chạm đếm ngôi sao")];
    vi.mocked(teacherApi.currentErrors).mockResolvedValue(errors);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      suggestion(errors[0], { id: 9, status: "ACCEPTED", assignmentId: 31, assignedExerciseId: 1, assignedExerciseTitle: "Kéo đồ vật vào khay", exerciseChoices: [] }),
      suggestion(errors[1]),
    ] as never);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    expect(await within(reviews).findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(within(reviews).getByRole("link", { name: "Xem ở Bài đã giao" })).toHaveAttribute("href", "/teacher/assignments");
    expect(within(reviews).getAllByRole("heading", { level: 3 })).toHaveLength(1);
    expect(within(screen.getByRole("button", { name: "Xem Kéo đồ vật vào khay" })).getByText("Đã giao ôn")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: "Xem Chạm đếm ngôi sao" })).queryByText("Đã giao ôn")).not.toBeInTheDocument();
  });

  it("says the student has no wrong question left once the latest answers are all correct", async () => {
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);

    renderPage();
    expect(await screen.findByText("Em không còn câu nào đang sai")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Hồ sơ học tập/ })).toHaveAttribute("href", "/teacher/students/7/learning");
  });
});
