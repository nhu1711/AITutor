import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherSupportPage } from "./TeacherSupportPage";

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 1, classes: [], pendingApproval: false, setClassId: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  difficultyGroups: vi.fn(), evidenceGroups: vi.fn(), evidenceOccurrences: vi.fn(), recommendations: vi.fn(), refreshRecommendations: vi.fn(), reviewRecommendationGroup: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const student = (studentId: number, fullName: string) => ({ studentId, fullName, attemptCount: 2, occurrences: 2, lastObservedAt: null });
const group = (errorCode: string, errorName: string, students: ReturnType<typeof student>[]) => ({
  lessonId: 7, lessonCode: "L7", lessonTitle: "Sắp thứ tự số", errorCode, errorName, patternStatus: "STABLE_PATTERN" as const,
  skillCodes: ["NUM-04"], occurrences: 2, students,
});
const rec = (id: number, studentId: number, studentName: string) => ({
  id, studentId, studentName, skillCode: "NUM-04", skillName: "Sắp thứ tự", type: "REVIEW", reason: "", evidenceAttemptCount: 2,
  masteryLevel: "DEVELOPING", evidenceObservedAt: null, suggestedExerciseId: 9, suggestedExerciseTitle: "Sắp thứ tự (bộ 2)",
  exerciseChoices: [], status: "PENDING", assignmentId: null,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><TeacherSupportPage /></MemoryRouter></QueryClientProvider>);
}

describe("TeacherSupportPage", () => {
  it("groups students by lesson, hides recogniser errors and assigns one review to the group", async () => {
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([
      group("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", [student(1, "An Nhiên"), student(2, "Bảo Anh")]),
      group("SPOKEN_NUMBER_MISMATCH", "Số đọc được nhận diện khác đáp án", [student(3, "Chi Mai")]),
    ]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên"), rec(12, 2, "Bảo Anh")]);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [11, 12], status: "ACCEPTED", assignmentId: 5 } as never);

    renderPage();
    expect(await screen.findByText("⚠ 2 em cần giúp")).toBeInTheDocument();
    expect(screen.queryByText(/nhận diện/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Xem nhóm/ }));
    expect(await screen.findByRole("checkbox", { name: "Chọn An Nhiên" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [11, 12], decision: "ACCEPTED" }, false));
  });

  it("counts only students who repeat an error and marks single mistakes as 'watch' (BR-08)", async () => {
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([
      group("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", [student(1, "An Nhiên")]),
      { ...group("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", [{ ...student(2, "Bảo Anh"), attemptCount: 1 }]), patternStatus: "POTENTIAL_DIFFICULTY" as const },
      { ...group("ORDER_GAP", "Bỏ sót số", [{ ...student(3, "Chi Mai"), attemptCount: 1 }]), lessonId: 8, patternStatus: "POTENTIAL_DIFFICULTY" as const },
    ]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên")]);

    renderPage();
    expect(await screen.findByText("⚠ 1 em cần giúp")).toBeInTheDocument();
    expect(screen.getByText("1 em · 1 bài")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Xem nhóm/ }));
    expect(await screen.findByText("Mới sai 1 lần, cần theo dõi thêm")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
  });

  it("switches to a by-student view and opens one student's page", async () => {
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([
      group("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", [student(1, "An Nhiên"), student(2, "Bảo Anh")]),
      { ...group("ORDER_GAP", "Bỏ sót số", [student(1, "An Nhiên")]), lessonId: 8, lessonTitle: "Điền số" },
    ]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([rec(11, 1, "An Nhiên")]);

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Theo học sinh/ }));
    const cards = await screen.findAllByRole("link", { name: /Xem em này/ });
    expect(cards.map((card) => card.getAttribute("href"))).toEqual(["/teacher/errors/students/1", "/teacher/errors/students/2"]);
    expect(within(cards[0]).getByText("2 bài cần ôn")).toBeInTheDocument();
    expect(within(cards[0]).getByText("1 đề xuất ôn tập")).toBeInTheDocument();
  });

  it("lets the teacher swap the review exercise and shows who already got one", async () => {
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([
      group("ORDER_WRONG_POSITION", "Thứ tự số chưa đúng", [student(1, "An Nhiên"), student(2, "Bảo Anh")]),
    ]);
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([
      { ...rec(11, 1, "An Nhiên"), exerciseChoices: [{ id: 9, title: "Sắp thứ tự (bộ 2)" }, { id: 10, title: "Sắp thứ tự (bộ 3)" }] },
      { ...rec(12, 2, "Bảo Anh"), status: "ACCEPTED", assignmentId: 4 },
    ]);
    vi.mocked(teacherApi.reviewRecommendationGroup).mockResolvedValue({ recommendationIds: [11], status: "MODIFIED", assignmentId: 6 } as never);

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Xem nhóm/ }));
    expect(await screen.findByText("Đã giao ôn tập")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Chọn Bảo Anh" })).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox", { name: "Bài ôn tập" }), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Giao ôn tập/ }));
    await waitFor(() => expect(teacherApi.reviewRecommendationGroup).toHaveBeenCalledWith(1, { recommendationIds: [11], decision: "MODIFIED", exerciseId: 10 }, false));
  });
});
