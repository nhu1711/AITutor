import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { TeacherStudentProfilePage } from "./TeacherStudentProfilePage";

vi.mock("./useTeacherProfileData", () => ({
  useTeacherProfileData: () => ({ classId: 10, profile: { id: 42, username: "" }, studentProfileApi: {
    account: async () => ({ fullName: "Gia Huy", classroom: "Lớp 1A", teacherName: "Cô Lan", classrooms: [{ classroomName: "Lớp 1A", teacherName: "Cô Lan" }] }),
    skills: async () => [{ gradeNumber: 1, gradeName: "Lớp 1", subjectCode: "MATH", subjectName: "Toán", topicCode: "TOP-01", topicName: "Các số từ 0 đến 10", lessonCode: "L-01", lessonTitle: "Đếm số", skillCode: "NUM-01", skillName: "Đếm số", recordedMastery: "MASTERED", practiceCount: 2, hasSnapshotHistory: true, inProgress: false }],
    history: async () => ({ items: [{ kind: "ASSESSMENT", id: 7, title: "Kiểm tra đếm số", lessonTitle: "Đếm số", skillCode: "NUM-01", completedAt: "2026-12-21T00:00:00Z", correctCount: 4, totalCount: 5 }], hasMore: false }),
    assessment: async () => ({ title: "Kiểm tra đếm số", lessonTitle: "Đếm số", skillName: "Đếm số", completedAt: "2026-12-21T00:00:00Z", correctCount: 4, totalCount: 5, recordedMastery: "MASTERED", snapshotAvailable: true }),
  } }),
}));
vi.mock("../campus/TeacherClassContext", () => ({ useTeacherCampus: () => ({ classId: 10, classes: [] }) }));
afterEach(cleanup);

it("shows the same account, results and progress sections with a student's data", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/teacher/students/42/learning"]}><Routes><Route path="/teacher/students/:studentId/learning" element={<TeacherStudentProfilePage/>}/></Routes></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Gia Huy")).toBeInTheDocument();
  expect(screen.getByText(/Cô Lan/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Kết quả bài làm" }));
  fireEvent.click(await screen.findByRole("button", { name: /Kiểm tra đếm số/ }));
  expect(await screen.findByRole("link", { name: "Xem câu trả lời trực quan" })).toHaveAttribute("href", "/teacher/students/42/learning?skill=NUM-01");
  fireEvent.click(screen.getByRole("link", { name: "Tiến độ học tập" }));
  expect(await screen.findByText("Phân bố mức ghi nhận theo kỹ năng")).toBeInTheDocument();
});
