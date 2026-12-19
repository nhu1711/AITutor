import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherCampusLayout } from "./TeacherCampusLayout";
import { TeacherOverviewPage } from "./TeacherOverviewPage";
import { CatBuddy } from "./CatBuddy";

vi.mock("../../../app/auth", () => ({
  useAuth: () => ({ profile: { username: "co.mai", teacherApprovalStatus: "APPROVED" }, setRole: vi.fn() }),
}));
vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), assignments: vi.fn(), recommendations: vi.fn(), difficultyGroups: vi.fn(),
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
  it("shows the cat speech bubble when the banner cat is clicked", () => {
    render(<div className="teacher-campus"><section className="hero"><CatBuddy lines={["Mình cùng xem tiến độ nhé!"]} /></section></div>);
    fireEvent.click(screen.getByRole("button", { name: "Nghe mèo gợi ý" }));
    expect(document.querySelector(".tc-buddy-speech")).toHaveTextContent("Mình cùng xem tiến độ nhé!");
  });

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
    vi.mocked(teacherApi.recommendations).mockResolvedValue([]);
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 1, students: [] });

    renderAt("/teacher");
    expect(await screen.findByRole("heading", { name: "Lớp fixture" }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Chọn lớp" })).toHaveValue("1");
    const openTasks = await screen.findByRole("link", { name: /Bài đang giao/ });
    expect(await within(openTasks).findByText("1")).toBeInTheDocument();
    expect(screen.getByText("Bài fixture")).toBeInTheDocument();
    expect(screen.queryByText("Bài đã đóng")).not.toBeInTheDocument();
    expect(screen.getByText("Không có đề xuất nào đang chờ duyệt.")).toBeInTheDocument();
  });

  it("invites a teacher without classes to create one", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    renderAt("/teacher");
    expect(await screen.findByRole("link", { name: /Tạo lớp/ })).toHaveAttribute("href", "/teacher/classes");
  });
});
