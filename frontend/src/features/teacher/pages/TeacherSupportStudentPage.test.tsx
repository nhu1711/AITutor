import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
    expect(within(card).getByText("Kiểm tra")).toBeInTheDocument();
    expect(within(card).getByText("Luyện tập")).toBeInTheDocument();
    expect(screen.queryByText(/nhận diện/)).not.toBeInTheDocument();
    fireEvent.click(card);
    expect(await screen.findByRole("dialog", { name: "Kéo đồ vật vào khay" })).toBeInTheDocument();
    expect(teacherApi.attemptReview).toHaveBeenCalledWith(1, 7, 10);
  });
});
