import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { teacherApi } from "../api/teacherApi";
import { TeacherCorePage } from "./TeacherCorePage";

vi.mock("../api/teacherApi", () => ({
  teacherApi: {
    grades: vi.fn(),
    classes: vi.fn(),
    createClass: vi.fn(),
    updateClass: vi.fn(),
    students: vi.fn(),
    enroll: vi.fn(),
    removeStudent: vi.fn(),
    content: vi.fn(),
    curriculum: vi.fn(),
    assignments: vi.fn(),
    assignmentStatus: vi.fn(),
    createAssignment: vi.fn(),
    createAssessment: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TeacherCorePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockBaseClassData() {
  vi.mocked(teacherApi.grades).mockResolvedValue([{ id: 1, name: "Lớp 1" }]);
  vi.mocked(teacherApi.classes).mockResolvedValue([
    {
      id: 10,
      name: "Lớp 1A",
      classCode: "C-1A",
      gradeId: 1,
      schoolYear: "2026-2027",
      studentCount: 1,
    },
  ]);
  vi.mocked(teacherApi.students).mockResolvedValue([
    { id: 42, username: "be_an", fullName: "Bé An", gradeId: null },
  ]);
  vi.mocked(teacherApi.curriculum).mockResolvedValue([
    {
      id: 1,
      code: "L-NUM-COUNT",
      title: "Đếm số từ 0 đến 10",
      subjectName: "Toán",
      topicName: "Các số từ 0 đến 10",
    },
    {
      id: 2,
      code: "L-OPS-01",
      title: "Phép cộng trong phạm vi 10",
      subjectName: "Toán",
      topicName: "Phép cộng, phép trừ trong phạm vi 10",
    },
  ]);
  vi.mocked(teacherApi.content).mockResolvedValue([
    ...[1, 2, 3, 4, 5, 6].map((idx) => ({
      id: 100 + idx,
      kind: "EXERCISE" as const,
      code: `EX-N01-0${idx}`,
      title: `Bài đếm số ${idx}`,
      gradeId: 1,
      subjectName: "Toán",
      topicName: "Các số từ 0 đến 10",
      lessonCode: "L-NUM-COUNT",
      lessonTitle: "Đếm số từ 0 đến 10",
      skillCode: "NUM-01",
      skillName: "Đếm đối tượng trong phạm vi 10",
      exerciseType: "MULTIPLE_CHOICE",
    })),
    {
      id: 201,
      kind: "EXERCISE" as const,
      code: "EX-OPS01-01",
      title: "Cộng hai nhóm táo",
      gradeId: 1,
      subjectName: "Toán",
      topicName: "Phép cộng, phép trừ trong phạm vi 10",
      lessonCode: "L-OPS-01",
      lessonTitle: "Phép cộng trong phạm vi 10",
      skillCode: "OPS-01",
      skillName: "Cộng phạm vi 10",
      exerciseType: "OPS_ACTIVITY",
    },
    {
      id: 301,
      kind: "ASSESSMENT" as const,
      code: "assessment-skill-num-02",
      title: "Kiểm tra đọc số từ 0 đến 10",
      gradeId: 1,
      subjectName: "Toán",
      topicName: "Các số từ 0 đến 10",
      lessonCode: "LESSON-NUM-READ",
      lessonTitle: "Đọc số từ 0 đến 10",
      skillCode: "NUM-02",
      skillName: "Đọc số từ 0 đến 10",
      exerciseType: null,
      activeSetCode: "B",
      activeSetVersion: 2,
    },
  ]);
  vi.mocked(teacherApi.assignments).mockResolvedValue([]);
}

describe("TeacherCorePage", () => {
  it("enrolls a student without requiring a pre-assigned grade", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.enroll).mockResolvedValue({
      id: 55,
      username: "minh_anh",
      fullName: "minh_anh",
      gradeId: null,
    });

    renderPage();

    expect(await screen.findByText("Bé An")).toBeInTheDocument();
    fireEvent.change(
      screen.getByLabelText("Thêm học sinh bằng tên đăng nhập (username)"),
      { target: { value: "minh_anh" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Thêm học sinh" }));

    await waitFor(() => expect(teacherApi.enroll).toHaveBeenCalledWith(10, "minh_anh"));
    expect(await screen.findByText("Đã thêm học sinh vào lớp.")).toBeInTheDocument();
  });

  it("groups UC-11 curriculum by topic and guides UC-13 5-question assessment builder by skill", async () => {
    mockBaseClassData();
    renderPage();

    expect(await screen.findByText("Lớp 1A")).toBeInTheDocument();

    // UC-11 tab
    fireEvent.click(screen.getByRole("button", { name: /Chương trình & Học liệu/ }));
    expect(await screen.findByRole("button", { name: /Các số từ 0 đến 10/ })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Phép cộng, phép trừ trong phạm vi 10/ }),
    ).toBeInTheDocument();

    // UC-12 & UC-13 tab
    fireEvent.click(screen.getByRole("button", { name: /Giao bài/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Tạo bài đánh giá 5 câu/ }));

    expect(await screen.findByText("0 / 5 câu hỏi")).toBeInTheDocument();
    expect(screen.queryByText(/NUM-01|OPS-01/)).not.toBeInTheDocument();
    // Should list NUM-01 exercises and NOT mix OPS-01 exercises when NUM-01 is selected
    expect(screen.getByText("Bài đếm số 1")).toBeInTheDocument();
    expect(screen.queryByText("Cộng hai nhóm táo")).not.toBeInTheDocument();

    for (const idx of [1, 2, 3, 4, 5]) {
      fireEvent.click(screen.getByText(`Bài đếm số ${idx}`));
    }
    expect(screen.getByText("5 / 5 câu hỏi")).toBeInTheDocument();

    // Existing published assessment displays Admin's active published question set
    fireEvent.click(screen.getByRole("radio", { name: /Giao bài đánh giá có sẵn/ }));
    expect(await screen.findByText("Kiểm tra đọc số từ 0 đến 10")).toBeInTheDocument();
    expect(screen.getByText(/Bộ đề đang áp dụng: Bộ B · v2/)).toBeInTheDocument();
  });
});
