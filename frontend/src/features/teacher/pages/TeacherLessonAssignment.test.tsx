import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { teacherApi } from "../api/teacherApi";
import { TeacherLessonAssignment } from "./TeacherLessonAssignment";

vi.mock("../api/teacherApi", () => ({ teacherApi: { contentPreview: vi.fn() } }));
afterEach(cleanup);

const question = {
  id: "exercise-count-1", versionId: "v1", representationId: "multiple-choice", code: "EX-N01-01",
  title: "Cùng đếm quả táo", type: "MULTIPLE_CHOICE", difficulty: "MEDIUM", instruction: "Đếm quả táo rồi chọn đáp án.",
  instructionTts: "Đếm quả táo rồi chọn đáp án.", skillId: "skill-num-01",
  objects: [{ id: "apple-1", label: "Quả táo", symbol: "apple" }],
  options: [{ id: "1", label: "1" }, { id: "2", label: "2" }],
};

function renderAssignment(overrides: Partial<ComponentProps<typeof TeacherLessonAssignment>> = {}) {
  const onAssign = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const props: ComponentProps<typeof TeacherLessonAssignment> = {
    curriculum: [
      { id: 1, code: "L1", title: "Đếm đối tượng trong phạm vi 10", subjectName: "Toán", topicName: "Các số từ 0 đến 10" },
      { id: 2, code: "L2", title: "Đếm đối tượng trong phạm vi 20", subjectName: "Toán", topicName: "Các số từ 11 đến 20" },
    ],
    content: [],
    classes: [{ id: 10, name: "Lớp 1A", classCode: "C-1A", gradeId: 1, schoolYear: "2026-2027", studentCount: 2 }],
    selectedClassId: 10, studentCount: 2, busy: false, initialLessonCode: "L2", initialKind: "PRACTICE", initialContentIds: [1, 2],
    onClassChange: () => undefined, onChooseFromLibrary: () => undefined, onAssign,
    ...overrides,
  };
  render(<QueryClientProvider client={client}><TeacherLessonAssignment {...props}/></QueryClientProvider>);
  return onAssign;
}

it("shows the selected lesson's real activity preview and assigns the selected set with a deadline", async () => {
  vi.mocked(teacherApi.contentPreview).mockResolvedValue({
    id: 1, kind: "EXERCISE", title: "Đếm quả táo",
    questions: [{ id: 1, code: "EX-N01-01", title: "Cùng đếm quả táo", versionNumber: 1, question }],
  });
  const onAssign = renderAssignment({
    content: [
      { id: 1, code: "Q1", kind: "EXERCISE", title: "Đếm đối tượng trong phạm vi 10", gradeId: 1, lessonCode: "L1" },
      { id: 2, code: "Q2", kind: "EXERCISE", title: "Chạm đếm ngôi sao", gradeId: 1, lessonCode: "L1" },
      { id: 3, code: "A1", kind: "ASSESSMENT", title: "Kiểm tra", gradeId: 1, lessonCode: "L1" },
    ],
  });
  expect(screen.getAllByText("Đếm đối tượng trong phạm vi 10").length).toBeGreaterThan(0);
  expect(await screen.findByRole("heading", { name: "Cùng đếm quả táo" })).toBeInTheDocument();
  expect(screen.getByLabelText("Lớp nhận bài")).toHaveValue("10");
  expect(screen.queryByText(/bài luyện tập sẽ được giao cùng lúc/)).not.toBeInTheDocument();
  // The deadline is pre-filled (three days ahead, 20:00) so the class can be assigned in one click, and it stays editable.
  expect((screen.getByLabelText("Hạn hoàn thành") as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}T20:00$/);
  expect(screen.getByRole("button", { name: "Giao bài cho lớp" })).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Hạn hoàn thành"), { target: { value: "2099-01-01T10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Giao bài cho lớp" }));
  expect(onAssign).toHaveBeenCalledWith("PRACTICE", "Luyện tập: Đếm đối tượng trong phạm vi 10", [1, 2], "2099-01-01T10:00");
});

it("does not let a stale lesson route override the selected content's actual lesson", async () => {
  vi.mocked(teacherApi.contentPreview).mockResolvedValue({ id: 2, kind: "EXERCISE", title: "Câu hỏi", questions: [] });
  renderAssignment({
    content: [{ id: 2, code: "Q2", kind: "EXERCISE", title: "Đếm trong phạm vi 20", gradeId: 1, lessonCode: "L2" }],
  });
  await waitFor(() => expect(screen.getByRole("heading", { name: "Đếm đối tượng trong phạm vi 20" })).toBeInTheDocument());
  expect(screen.getByRole("heading", { name: "Bài luyện tập" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Đếm đối tượng trong phạm vi 10" })).not.toBeInTheDocument();
});

it("blocks a selection that mixes lesson codes instead of offering it for assignment", () => {
  const onAssign = renderAssignment({
    content: [
      { id: 1, code: "Q1", kind: "EXERCISE", title: "Đếm trong phạm vi 10", gradeId: 1, lessonCode: "L1" },
      { id: 2, code: "Q2", kind: "EXERCISE", title: "Đếm trong phạm vi 20", gradeId: 1, lessonCode: "L2" },
    ],
  });
  expect(screen.getByRole("heading", { name: "Nội dung không cùng bài học" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Giao bài cho lớp" })).not.toBeInTheDocument();
  expect(onAssign).not.toHaveBeenCalled();
});

it("ignores a material or assessment that shares a numeric id with the selected exercises", () => {
  vi.mocked(teacherApi.contentPreview).mockResolvedValue({ id: 1, kind: "EXERCISE", title: "Câu hỏi", questions: [] });
  renderAssignment({
    initialLessonCode: "L1", initialContentIds: [1, 2],
    content: [
      { id: 1, code: "M1", kind: "MATERIAL", title: "Học liệu bài khác", gradeId: 1, lessonCode: "L2" },
      { id: 2, code: "A2", kind: "ASSESSMENT", title: "Kiểm tra bài khác", gradeId: 1, lessonCode: "L2" },
      { id: 1, code: "Q1", kind: "EXERCISE", title: "Đếm đối tượng trong phạm vi 10", gradeId: 1, lessonCode: "L1" },
      { id: 2, code: "Q2", kind: "EXERCISE", title: "Chạm đếm ngôi sao", gradeId: 1, lessonCode: "L1" },
    ],
  });
  expect(screen.queryByText("Nội dung không cùng bài học")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Giao bài cho lớp" })).toBeInTheDocument();
});
