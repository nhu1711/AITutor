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
  classes: vi.fn(), assignments: vi.fn(), difficultyGroups: vi.fn(),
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
        assignedAt: "2026-12-01T00:00:00Z", availableFrom: null, dueAt: null, contentIds: [1], studentIds: [7] },
      { id: 6, classroomId: 1, title: "Bài đã đóng", description: null, kind: "PRACTICE", status: "CLOSED",
        assignedAt: "2026-12-01T00:00:00Z", availableFrom: null, dueAt: null, contentIds: [1], studentIds: [7] },
    ]);
    vi.mocked(teacherApi.assignmentStatus).mockResolvedValue([]);
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 1, students: [] });

    renderAt("/teacher");
    expect(await screen.findByRole("heading", { name: "Lớp fixture" }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chọn lớp" })).toHaveTextContent("Lớp fixture");
    expect(screen.getAllByRole("link", { name: /Hỗ trợ học sinh/ })[0]).toHaveAttribute("href", "/teacher/errors");
    const openTasks = await screen.findByRole("link", { name: /Bài đang giao/ });
    expect(await within(openTasks).findByText("1")).toBeInTheDocument();
    expect(screen.getByText("Bài fixture")).toBeInTheDocument();
    expect(screen.queryByText("Bài đã đóng")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa có đủ bằng chứng lỗi cần theo dõi.")).toBeInTheDocument();
  });

  it("counts only students who repeat an error as needing support (a single mistake is only watched)", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([
      { id: 1, name: "Lớp fixture", classCode: "FX-1", gradeId: 1, schoolYear: null, studentCount: 3 },
    ]);
    vi.mocked(teacherApi.assignments).mockResolvedValue([]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 1, students: [] });
    const group = (patternStatus: "STABLE_PATTERN" | "POTENTIAL_DIFFICULTY", studentId: number, name: string) => ({
      lessonId: 1, lessonCode: "L1", lessonTitle: "Đếm", errorCode: "COUNT_SKIP", errorName: "Đếm sót", patternStatus,
      skillCodes: ["NUM-01"], occurrences: 2,
      students: [{ studentId, fullName: name, attemptCount: patternStatus === "STABLE_PATTERN" ? 2 : 1, occurrences: 2, lastObservedAt: null }],
    });
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([group("STABLE_PATTERN", 1, "Bé Lặp"), group("POTENTIAL_DIFFICULTY", 2, "Bé Một Lần")]);

    renderAt("/teacher");
    expect(await screen.findByText("Bé Lặp")).toBeInTheDocument();
    expect(screen.queryByText("Bé Một Lần")).not.toBeInTheDocument();
    const metric = screen.getByRole("link", { name: /Cần hỗ trợ/ });
    expect(within(metric).getByText("1")).toBeInTheDocument();
  });

  it("invites a teacher without classes to create one", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    renderAt("/teacher");
    expect(await screen.findByRole("link", { name: /Tạo lớp/ })).toHaveAttribute("href", "/teacher/classes");
  });
});
