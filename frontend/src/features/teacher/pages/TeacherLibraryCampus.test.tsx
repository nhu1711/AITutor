import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { TeacherLibraryCampus } from "./TeacherLibraryCampus";

vi.mock("../api/teacherApi", () => ({ teacherApi: { grades: vi.fn().mockResolvedValue([{ id: 1, name: "Lớp 1" }]) } }));

afterEach(cleanup);

function Providers({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

function AssignmentTarget() {
  const location = useLocation();
  return <div>Đã chọn: {(location.state as { contentIds: number[] }).contentIds.join(",")}</div>;
}

function AssignmentPath() {
  const location = useLocation();
  return <output aria-label="Đường dẫn">{location.pathname}</output>;
}

it("shows topics and read-only lesson previews without assignment actions", () => {
  render(<Providers><MemoryRouter initialEntries={["/teacher/library"]}><Routes>
    <Route path="/teacher/library" element={<TeacherLibraryCampus classId={10} loading={false}
      curriculum={[{ id: 1, code: "L-01", title: "Đếm đồ vật", subjectName: "Toán", topicName: "Các số từ 0 đến 10" }]}
      content={[
        { id: 1, kind: "MATERIAL", code: "M-01", title: "Học đếm", gradeId: 1, lessonCode: "L-01" },
        { id: 2, kind: "EXERCISE", code: "E-01", title: "Đếm táo", gradeId: 1, lessonCode: "L-01" },
        { id: 3, kind: "ASSESSMENT", code: "A-01", title: "Kiểm tra đếm", gradeId: 1, lessonCode: "L-01" },
      ]} renderPreview={() => <p>Nội dung học liệu thật</p>} renderContentPreview={(item) => <p>Xem câu hỏi: {item.title}</p>} renderPracticePreview={() => <p>Câu đầu tiên hiển thị ngay</p>}/>}/>
    <Route path="/teacher/assignments" element={<AssignmentTarget/>}/>
  </Routes></MemoryRouter></Providers>);
  fireEvent.click(screen.getByRole("button", { name: /Các số từ 0 đến 10/ }));
  expect(screen.getByRole("heading", { name: "Toán" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Các số từ 0 đến 10/ })).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(screen.getByRole("button", { name: /Vào bài học/ }));
  expect(screen.getByText("1 bài luyện tập")).toBeInTheDocument();
  expect(screen.getByText("1 bài kiểm tra")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Học bài/ }));
  expect(screen.getByText("Nội dung học liệu thật")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Quay lại bài học/ }));
  fireEvent.click(screen.getByRole("button", { name: /Kiểm tra/ }));
  expect(screen.getByText("Xem câu hỏi: Kiểm tra đếm")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Quay lại bài học/ }));
  fireEvent.click(screen.getByRole("button", { name: /Luyện tập/ }));
  expect(screen.getByText("Câu đầu tiên hiển thị ngay")).toBeInTheDocument();
  expect(screen.queryByText(/Xem trước bài luyện tập/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Giao bài/ })).not.toBeInTheDocument();
});

it("keeps the assign flow inside the teacher assignments page", () => {
  const onSelectAssignmentContent = vi.fn();
  render(<Providers><MemoryRouter initialEntries={["/teacher/assignments"]}><Routes>
    <Route path="/teacher/assignments" element={<>
      <AssignmentPath />
      <TeacherLibraryCampus classId={10} loading={false} assignmentFlow onSelectAssignmentContent={onSelectAssignmentContent}
        curriculum={[{ id: 1, code: "L-01", title: "Đếm đồ vật", subjectName: "Toán", topicName: "Các số từ 0 đến 10" }]}
        content={[{ id: 2, kind: "EXERCISE", code: "E-01", title: "Đếm táo", gradeId: 1, lessonCode: "L-01" }]}
        renderPreview={() => <p>Nội dung học liệu</p>} renderContentPreview={() => <p>Xem câu hỏi</p>}
        renderPracticePreview={() => <p>Câu luyện tập đầu tiên</p>} />
    </>} />
  </Routes></MemoryRouter></Providers>);
  fireEvent.click(screen.getByRole("button", { name: /Các số từ 0 đến 10/ }));
  fireEvent.click(screen.getByRole("button", { name: /Vào bài học/ }));
  fireEvent.click(screen.getByRole("button", { name: /Luyện tập/ }));
  fireEvent.click(screen.getByRole("button", { name: "Giao bài luyện tập cho lớp" }));

  expect(onSelectAssignmentContent).toHaveBeenCalledWith("PRACTICE", "L-01", [2]);
  expect(screen.getByLabelText("Đường dẫn")).toHaveTextContent("/teacher/assignments");
  expect(screen.queryByText(/Chọn chủ đề, bài học và hoạt động muốn giao/)).not.toBeInTheDocument();
});

it("keeps assessment content in the selected lesson's primary skill", () => {
  render(<Providers><MemoryRouter initialEntries={["/teacher/library"]}>
    <TeacherLibraryCampus classId={10} loading={false}
      curriculum={[{ id: 1, code: "L-01", title: "Đếm đối tượng trong phạm vi 10", subjectName: "Toán", topicName: "Các số từ 0 đến 10" }]}
      content={[
        { id: 10, kind: "LESSON", code: "L-01", title: "Đếm đối tượng trong phạm vi 10", gradeId: 1, lessonCode: "L-01", skillCode: "NUM-01" },
        ...Array.from({ length: 7 }, (_, index) => ({ id: 20 + index, kind: "EXERCISE" as const, code: `E-${index}`, title: `Bài luyện tập ${index + 1}`, gradeId: 1, lessonCode: "L-01", skillCode: "NUM-01" })),
        { id: 30, kind: "ASSESSMENT", code: "A-01", title: "Kiểm tra đếm đối tượng trong phạm vi 10", gradeId: 1, lessonCode: "L-01", skillCode: "NUM-01" },
        { id: 31, kind: "ASSESSMENT", code: "A-02", title: "Kiểm tra đọc số từ 0 đến 10", gradeId: 1, lessonCode: "L-01", skillCode: "NUM-02" },
        { id: 32, kind: "ASSESSMENT", code: "A-11", title: "Kiểm tra đếm đối tượng trong phạm vi 20", gradeId: 1, lessonCode: "L-01", skillCode: "NUM-11" },
      ]}
      renderPreview={() => null} renderContentPreview={(item) => <p>Xem câu hỏi: {item.title}</p>} renderPracticePreview={() => null}/>
  </MemoryRouter></Providers>);
  fireEvent.click(screen.getByRole("button", { name: /Các số từ 0 đến 10/ }));
  fireEvent.click(screen.getByRole("button", { name: /Vào bài học/ }));
  expect(screen.getByText("7 bài luyện tập")).toBeInTheDocument();
  expect(screen.getByText("1 bài kiểm tra")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Kiểm tra/ }));
  expect(screen.getByText("Xem câu hỏi: Kiểm tra đếm đối tượng trong phạm vi 10")).toBeInTheDocument();
  expect(screen.queryByText(/Kiểm tra đọc số/)).not.toBeInTheDocument();
  expect(screen.queryByText(/phạm vi 20/)).not.toBeInTheDocument();
});
