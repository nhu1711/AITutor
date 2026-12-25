import { cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherCampusLayout } from "./TeacherCampusLayout";
import { TeacherOverviewPage } from "./TeacherOverviewPage";

vi.mock("../../../app/auth", () => ({
  useAuth: () => ({ profile: { username: "co.mai", teacherApprovalStatus: "APPROVED" }, setRole: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), assignments: vi.fn(), currentErrors: vi.fn(),
  classProgress: vi.fn(), assignmentStatus: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); sessionStorage.clear(); });

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/teacher" element={<TeacherCampusLayout />}>
            <Route index element={<TeacherOverviewPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Teacher campus", () => {
  it("shows the overview of the selected class from real API data only", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([
      { id: 1, name: "Lớp fixture", classCode: "FX-1", gradeId: 1, schoolYear: null, studentCount: 3 },
    ]);
    vi.mocked(teacherApi.assignments).mockResolvedValue([
      { id: 5, classroomId: 1, title: "Bài fixture", description: null, kind: "PRACTICE", status: "ACTIVE",
        assignedAt: "2026-12-01T00:00:00Z", availableFrom: null, dueAt: null, contentIds: [1], studentIds: [7], review: false },
      { id: 6, classroomId: 1, title: "Bài đã đóng", description: null, kind: "PRACTICE", status: "CLOSED",
        assignedAt: "2026-12-01T00:00:00Z", availableFrom: null, dueAt: null, contentIds: [1], studentIds: [7], review: false },
    ]);
    vi.mocked(teacherApi.assignmentStatus).mockResolvedValue([]);
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 1, students: [] });

    renderAt("/teacher");
    expect(await screen.findByRole("heading", { name: "Lớp fixture" }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chọn lớp" })).toHaveTextContent("Lớp fixture");
    expect(screen.getAllByRole("link", { name: /Hỗ trợ học sinh/ })[0]).toHaveAttribute("href", "/teacher/errors");
    const openTasks = await screen.findByRole("link", { name: /Bài đang giao/ });
    expect(await within(openTasks).findByText("1")).toBeInTheDocument();
    expect(screen.getByText("Bài fixture")).toBeInTheDocument();
    expect(screen.queryByText("Bài đã đóng")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa có em nào còn câu đang sai.")).toBeInTheDocument();
  });

  it("counts every student who has a wrong question right now as needing support, once, whatever the number of questions", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([
      { id: 1, name: "Lớp fixture", classCode: "FX-1", gradeId: 1, schoolYear: null, studentCount: 3 },
    ]);
    vi.mocked(teacherApi.assignments).mockResolvedValue([]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 1, students: [] });
    const wrong = (studentId: number, fullName: string, exerciseId: number) => ({
      studentId, fullName, lessonId: 1, lessonCode: "L1", lessonTitle: "Đếm", skillCode: "NUM-01", skillName: "Đếm",
      exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle: `Câu ${exerciseId}`, attemptId: exerciseId, context: "PRACTICE" as const,
      attemptNumber: 1, observedAt: "2026-12-01T00:00:00Z",
    });
    vi.mocked(teacherApi.currentErrors).mockResolvedValue([wrong(1, "Bé Hai Câu", 1), wrong(1, "Bé Hai Câu", 2), wrong(2, "Bé Một Câu", 3)]);

    renderAt("/teacher");
    expect(await screen.findByText("Bé Hai Câu")).toBeInTheDocument();
    expect(screen.getByText("Bé Một Câu")).toBeInTheDocument();
    expect(screen.getByText("2 câu sai")).toBeInTheDocument();
    expect(screen.getByText("1 câu sai")).toBeInTheDocument();
    const metric = screen.getByRole("link", { name: /Cần hỗ trợ/ });
    expect(within(metric).getByText("2")).toBeInTheDocument();
  });

  it("invites a teacher without classes to create one", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    renderAt("/teacher");
    expect(await screen.findByRole("link", { name: /Tạo lớp/ })).toHaveAttribute("href", "/teacher/classes");
  });
});
