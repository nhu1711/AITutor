import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherSupportStudentPage } from "./TeacherSupportStudentPage";

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 1, classes: [], pendingApproval: false, setClassId: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  students: vi.fn(), evidenceGroups: vi.fn(), evidenceOccurrences: vi.fn(), recommendations: vi.fn(),
  reviewRecommendationGroup: vi.fn(), attemptReview: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const pair = (errorCode: string, errorName: string) => ({
  skillCode: "NUM-01", errorCode, errorName, occurrences: 2, affectedStudents: 1,
  students: [{ studentId: 7, fullName: "Bích Ngọc", occurrences: 2, attemptCount: 2, lastObservedAt: null }],
});
const occurrence = (evidenceId: number, errorCode: string, errorName: string, context: "PRACTICE" | "ASSESSMENT") => ({
  evidenceId, attemptId: evidenceId * 10, skillCode: "NUM-01", errorCode, errorName, description: null, confidence: null,
  observedAt: "2026-12-19T08:05:00Z", exerciseTitle: "Kéo đồ vật vào khay", exerciseCode: "EX-1", exerciseVersion: 1, context, attemptNumber: 1,
  startedAt: null, submittedAt: "2026-12-19T08:05:00Z",
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/teacher/errors/students/7"]}>
    <Routes><Route path="/teacher/errors/students/:studentId" element={<TeacherSupportStudentPage />} /></Routes>
  </MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportStudentPage", () => {
  it("shows one card per exercise with its error and time, and opens the answer on tap", async () => {
    vi.mocked(teacherApi.students).mockResolvedValue([{ id: 7, fullName: "Bích Ngọc", username: "hs18" } as never]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([
      pair("TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng"), pair("SPOKEN_NUMBER_MISMATCH", "Số đọc được nhận diện khác đáp án"),
    ]);
    vi.mocked(teacherApi.evidenceOccurrences).mockResolvedValue([
      occurrence(1, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "ASSESSMENT"),
      occurrence(2, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "PRACTICE"),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    vi.mocked(teacherApi.attemptReview).mockResolvedValue({
      exerciseTitle: "Kéo đồ vật vào khay", question: { type: "TEXT", prompt: "Kéo 9 vật" }, answer: "10 vật", correctAnswer: "9 vật", correct: false, hints: [],
    } as never);

    renderPage();
    expect(await screen.findByRole("heading", { name: "Bích Ngọc" })).toBeInTheDocument();
    const card = await screen.findByRole("button", { name: "Xem Kéo đồ vật vào khay" });
    expect(within(card).getByText("2 lần sai")).toBeInTheDocument();
    expect(within(card).getByText(/Kiểm tra · Luyện tập/)).toBeInTheDocument();
    expect(screen.queryByText(/nhận diện/)).not.toBeInTheDocument();
    fireEvent.click(card);
    expect(await screen.findByRole("dialog", { name: "Kéo đồ vật vào khay" })).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(1, 7, 10);
  });

  it("summarises the student, suggests the top reviews first and filters the exercises by error", async () => {
    vi.mocked(teacherApi.students).mockResolvedValue([{ id: 7, fullName: "Bích Ngọc", username: "hs18" } as never]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([pair("TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng"), pair("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng")]);
    vi.mocked(teacherApi.evidenceOccurrences).mockImplementation(async (_class, _skill, errorCode) => errorCode === "ORDER_WRONG_POSITION"
      ? [{ ...occurrence(3, "ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", "ASSESSMENT"), exerciseTitle: "Sắp xếp các số" }]
      : [occurrence(1, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "ASSESSMENT"), occurrence(2, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "PRACTICE")]);
    const rec = (id: number, skillName: string, count: number) => ({
      id, studentId: 7, studentName: "Bích Ngọc", skillCode: `S${id}`, skillName, type: "REVIEW", reason: "", evidenceAttemptCount: count, masteryLevel: "DEVELOPING",
      evidenceObservedAt: null, suggestedExerciseId: id, suggestedExerciseTitle: `Ôn ${skillName}`, exerciseChoices: [], status: "PENDING", assignmentId: null,
    });
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(1, "Kỹ năng A", 2), rec(2, "Kỹ năng B", 5), rec(3, "Kỹ năng C", 3), rec(4, "Kỹ năng D", 4)]);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [2], status: "ACCEPTED", assignmentId: 1 } as never);

    renderPage();
    expect(await screen.findByText("Hay nhầm nhất:")).toBeInTheDocument();
    const reviews = screen.getByRole("region", { name: "Nên ôn ngay" });
    expect(within(reviews).getAllByRole("heading", { level: 3 }).map((item) => item.textContent)).toEqual(["Kỹ năng B", "Kỹ năng D", "Kỹ năng C"]);
    fireEvent.click(within(reviews).getByRole("button", { name: "Xem thêm 1 đề xuất" }));
    expect(within(reviews).getAllByRole("heading", { level: 3 })).toHaveLength(4);
    fireEvent.click(within(reviews).getAllByRole("button", { name: /Giao ôn tập/ })[0]);
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [2], decision: "ACCEPTED" }, false));

    fireEvent.click(screen.getByRole("button", { name: /Thứ tự số chưa đúng/ }));
    expect(screen.queryByRole("button", { name: "Xem Kéo đồ vật vào khay" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xem Sắp xếp các số" })).toBeInTheDocument();
  });

  it("says a review was already assigned instead of claiming there is no recommendation", async () => {
    vi.mocked(teacherApi.students).mockResolvedValue([{ id: 7, fullName: "Bích Ngọc", username: "hs18" } as never]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([pair("TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng")]);
    vi.mocked(teacherApi.evidenceOccurrences).mockResolvedValue([
      occurrence(1, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "ASSESSMENT"),
      occurrence(2, "TARGET_COUNT_MISMATCH", "Số đồ vật trong khay chưa đúng", "PRACTICE"),
    ]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([{
      id: 9, studentId: 7, studentName: "Bích Ngọc", skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10", type: "REVIEW", reason: "",
      evidenceAttemptCount: 2, masteryLevel: "DEVELOPING", evidenceObservedAt: null, suggestedExerciseId: 5, suggestedExerciseTitle: "Chạm đếm ngôi sao",
      exerciseChoices: [], status: "MODIFIED", assignmentId: 31,
    }]);

    renderPage();
    const reviews = await screen.findByRole("region", { name: "Nên ôn ngay" });
    expect(await within(reviews).findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(within(reviews).getByText("Đếm đối tượng trong phạm vi 10")).toBeInTheDocument();
    expect(within(reviews).getByRole("link", { name: "Xem ở Bài đã giao" })).toHaveAttribute("href", "/teacher/assignments");
    expect(within(reviews).queryByText(/Chưa có đề xuất/)).not.toBeInTheDocument();
  });
});
