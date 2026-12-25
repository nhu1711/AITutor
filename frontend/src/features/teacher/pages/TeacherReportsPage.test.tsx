import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherReportsPage } from "./TeacherReportsPage";

const campus = vi.hoisted(() => ({ value: { classId: 5 as number | null, classes: [], pendingApproval: false, setClassId: () => undefined } }));
vi.mock("../campus/TeacherClassContext", () => ({ useTeacherCampus: () => campus.value }));
vi.mock("../api/teacherApi", () => ({ teacherApi: { classProgress: vi.fn(), skillMastery: vi.fn(), studentLearning: vi.fn(), difficultyGroups: vi.fn().mockResolvedValue([]) } }));

afterEach(() => { cleanup(); vi.clearAllMocks(); campus.value = { ...campus.value, classId: 5 }; });

const progress = (studentId: number, fullName: string, over: Record<string, unknown> = {}) => ({
  studentId, username: `u${studentId}`, fullName, masteredSkills: 0, developingSkills: 0, assessedSkills: 0, assignedWork: 2, completedWork: 1,
  assessmentAccuracyPercent: null, practiceAttempts: 0, practiceCorrect: 0, practiceAccuracyPercent: null, practiceHintUses: 0, practiceAiSupportUses: 0, ...over,
});
const skill = (skillCode: string, skillName: string, over: Record<string, unknown> = {}) => ({
  skillCode, skillName, totalStudents: 3, mastered: 0, nearlyMastered: 0, developing: 0, notStarted: 3, ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><TeacherReportsPage /></MemoryRouter></QueryClientProvider>);
}

describe("TeacherReportsPage", () => {
  const group = (patternStatus: "STABLE_PATTERN" | "POTENTIAL_DIFFICULTY", studentId: number) => ({
    lessonId: 1, lessonCode: "L1", lessonTitle: "Đếm", errorCode: "COUNT_SKIP", errorName: "Đếm sót", patternStatus, skillCodes: ["NUM-01"], occurrences: 2,
    students: [{ studentId, fullName: `HS ${studentId}`, attemptCount: patternStatus === "STABLE_PATTERN" ? 2 : 1, occurrences: 2, lastObservedAt: "2026-12-01T00:00:00Z" }],
  });

  it("puts students who repeat an error first, like the support page, and links each to the standalone profile", async () => {
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([group("STABLE_PATTERN", 2), group("POTENTIAL_DIFFICULTY", 1)]);
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [
      progress(1, "Bình", { assessedSkills: 2, masteredSkills: 2, assessmentAccuracyPercent: 90 }),
      progress(2, "An", { assessedSkills: 2, masteredSkills: 0, assessmentAccuracyPercent: 30 }),
      progress(3, "Cúc"),
    ] });
    vi.mocked(teacherApi.skillMastery).mockResolvedValue([skill("NUM-01", "Đếm", { mastered: 1, developing: 2, notStarted: 0 })]);
    renderPage();

    const links = await screen.findAllByRole("link", { name: /Cần hỗ trợ|Thành thạo|Chưa kiểm tra/ });
    const students = links.filter((link) => link.getAttribute("href")?.includes("/learning"));
    expect(students.map((link) => link.textContent)).toEqual([expect.stringContaining("An"), expect.stringContaining("Cúc"), expect.stringContaining("Bình")]);
    expect(students[0]).toHaveAttribute("href", "/teacher/students/2/learning");
    expect(teacherApi.studentLearning).not.toHaveBeenCalled();
  });

  it("marks a student who finished under half of the assigned work as behind instead of mastered", async () => {
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [
      progress(1, "Nam", { assessedSkills: 1, masteredSkills: 1, assessmentAccuracyPercent: 80, assignedWork: 16, completedWork: 3 }),
    ] });
    vi.mocked(teacherApi.skillMastery).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText("Chậm bài")).toBeInTheDocument();
    expect(screen.queryByText("Thành thạo")).not.toBeInTheDocument();
  });

  it("lists the weakest skills and filters the class progress when one is chosen", async () => {
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [progress(1, "An")] });
    vi.mocked(teacherApi.skillMastery).mockResolvedValue([
      skill("NUM-01", "Đếm", { mastered: 3, notStarted: 0 }),
      skill("NUM-02", "So sánh", { mastered: 0, developing: 3, notStarted: 0 }),
      skill("NUM-03", "Chưa ai làm"),
    ]);
    renderPage();

    const buttons = await screen.findAllByRole("button", { pressed: false });
    expect(buttons.map((button) => button.textContent)).toEqual([expect.stringContaining("So sánh"), expect.stringContaining("Đếm")]);
    expect(screen.getByText("1 kỹ năng chưa có học sinh nào làm kiểm tra.")).toBeInTheDocument();
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(teacherApi.classProgress).toHaveBeenLastCalledWith(5, expect.objectContaining({ skillCode: "NUM-02" })));
  });

  it("sends activity and local date filters, and rejects an inverted period", async () => {
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 5, students: [progress(1, "An")] });
    vi.mocked(teacherApi.skillMastery).mockResolvedValue([]);
    renderPage();
    await screen.findByText("An");

    fireEvent.change(screen.getByLabelText("Lọc tiến độ theo hoạt động"), { target: { value: "PRACTICE" } });
    fireEvent.change(screen.getByLabelText("Lọc tiến độ từ ngày"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Lọc tiến độ đến ngày"), { target: { value: "2026-12-02" } });
    await waitFor(() => expect(teacherApi.classProgress).toHaveBeenLastCalledWith(5, expect.objectContaining({
      activity: "PRACTICE", from: expect.any(String), to: expect.any(String) })));
    expect(screen.getByText(/Bài giao lọc theo ngày giao/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Lọc tiến độ từ ngày"), { target: { value: "2026-12-05" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Ngày bắt đầu phải trước");
  });

  it("asks the teacher to create a class instead of requesting data when there is none", () => {
    campus.value = { ...campus.value, classId: null };
    renderPage();
    expect(screen.getByRole("link", { name: "Tạo lớp" })).toBeInTheDocument();
    expect(teacherApi.classProgress).not.toHaveBeenCalled();
  });
});
