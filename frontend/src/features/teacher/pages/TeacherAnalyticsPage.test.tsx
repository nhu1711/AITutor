import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherAnalyticsPage } from "./TeacherAnalyticsPage";

const evidenceOccurrencesMock = vi.hoisted(() => vi.fn());

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), classProgress: vi.fn(), evidenceGroups: vi.fn(), recommendations: vi.fn(),
  refreshRecommendations: vi.fn(), reviewRecommendation: vi.fn(), studentLearning: vi.fn(), skillHistory: vi.fn(),
  evidenceOccurrences: evidenceOccurrencesMock,
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("TeacherAnalyticsPage", () => {
  it("handles a teacher with no classes without requesting class data", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tiến độ và cá nhân hóa" })).toBeInTheDocument());
    expect(teacherApi.classProgress).not.toHaveBeenCalled();
    expect(screen.getByText("Chưa có lớp")).toBeInTheDocument();
  });

  it("opens the stored Attempt details for one Error Evidence student", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([{ id: 5, name: "Lớp 1", classCode: "L1",
      gradeId: 1, schoolYear: null, studentCount: 1 }]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [] });
    vi.mocked(teacherApi.evidenceGroups).mockResolvedValue([{
      skillCode: "NUM-01", errorCode: "OBJECT_SELECTION_INCOMPLETE", errorName: "Chọn thiếu đối tượng",
      occurrences: 1, affectedStudents: 1, students: [{ studentId: 42, fullName: "An",
        occurrences: 1, attemptCount: 1, lastObservedAt: "2026-12-03T10:00:00Z" }],
    }]);
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    evidenceOccurrencesMock.mockResolvedValue([{
      evidenceId: 901, attemptId: 123, skillCode: "NUM-01", errorCode: "OBJECT_SELECTION_INCOMPLETE",
      errorName: "Chọn thiếu đối tượng", description: "Ghi nhận số lượng được chọn chưa đủ.", confidence: 0.9,
      observedAt: "2026-12-03T10:00:00Z", exerciseCode: "EX-N01-01", exerciseTitle: "Cùng đếm quả táo",
      exerciseVersion: 2, context: "PRACTICE", attemptNumber: 1,
      startedAt: "2026-12-03T09:58:00Z", submittedAt: "2026-12-03T10:00:00Z",
    }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);

    const studentDisclosure = await screen.findByText(/An · 1 lần quan sát từ 1 lượt làm riêng biệt/);
    expect(screen.getByText(/Ngưỡng kỹ thuật tạm thời: cùng Error Type/)).toBeInTheDocument();
    fireEvent.click(studentDisclosure);
    await waitFor(() => expect(evidenceOccurrencesMock).toHaveBeenCalledWith(
      5, "NUM-01", "OBJECT_SELECTION_INCOMPLETE", 42,
    ));
    expect(await screen.findByText("Attempt #123 · EX-N01-01 · v2")).toBeInTheDocument();
    expect(screen.getByText(/Ghi nhận số lượng được chọn chưa đủ\./)).toBeInTheDocument();
  });
});
