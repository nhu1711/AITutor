import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterAll, afterEach, expect, it, vi } from "vitest";

vi.hoisted(() => { vi.stubEnv("VITE_API_MODE", "real"); });
vi.mock("../../app/auth", () => ({ useAuth: () => ({ profile: { id: 7, username: "student" } }) }));
vi.mock("./api", () => ({ studentProfileApi: {
  history: vi.fn().mockResolvedValue({ items: [{ kind:"ASSESSMENT", id:4, lessonTitle:"Đếm số", title:"Kiểm tra", completedAt:"2026-12-03T10:00:00Z", correct:null, correctCount:4, totalCount:5 }], hasMore:false }),
  assessment: vi.fn().mockResolvedValue({ title:"Kiểm tra", lessonTitle:"Đếm số", skillName:"Đếm số", completedAt:"2026-12-03T10:00:00Z", correctCount:4, totalCount:5, recordedMastery:"MASTERED", snapshotAvailable:true }),
  skills: vi.fn().mockResolvedValue([{ topicCode:"TOP-NUM10", topicName:"Các số", lessonCode:"L-NUM-COUNT", lessonTitle:"Đếm số", skillCode:"NUM-01", skillName:"Đếm số", recordedMastery:null, lastAssessedAt:null, practiceCount:1, inProgress:true, latestCorrect:null, latestTotal:null, latestCompletedAt:null, snapshotAvailable:false }]),
} }));
import { StudentProfileLayout, StudentProgressPage, StudentResultsPage } from "./StudentProfilePages";
import { studentProfileApi } from "./api";

afterEach(cleanup);
afterAll(() => vi.unstubAllEnvs());
function view(route: string) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions:{ queries:{ retry:false } } })}><MemoryRouter initialEntries={[route]}><Routes><Route path="/student/profile" element={<StudentProfileLayout />}><Route path="results" element={<StudentResultsPage />} /><Route path="progress" element={<StudentProgressPage />} /></Route></Routes></MemoryRouter></QueryClientProvider>);
}
it("shows a completed assessment summary without revealing answers", async () => {
  view("/student/profile/results");
  fireEvent.click(await screen.findByRole("button",{ name:/Đếm số/ }));
  expect(await screen.findByText("Chi tiết đáp án chưa được công bố.")).toBeInTheDocument();
  expect(screen.getByText(/Đã thành thạo \(thử nghiệm\)/)).toBeInTheDocument();
});
it("filters the results and keeps the selected sidebar route", async () => {
  view("/student/profile/results");
  await screen.findByRole("button",{ name:/Đếm số/ });
  fireEvent.change(screen.getByLabelText("Chọn bài"),{ target:{ value:"PRACTICE" } });
  expect(await screen.findByRole("link",{ name:"Kết quả bài làm" })).toHaveAttribute("aria-current","page");
  expect(studentProfileApi.history).toHaveBeenCalledWith("PRACTICE",0);
});
it("shows unassessed skills and ongoing work without inventing mastery", async () => {
  view("/student/profile/progress");
  expect(await screen.findByText("Đếm số")).toBeInTheDocument();
  expect(screen.getByText("Chưa đủ dữ liệu")).toBeInTheDocument();
  expect(screen.getByText(/Đang làm bài đánh giá/)).toBeInTheDocument();
  expect(screen.getByText(/Chưa có thông tin phê duyệt/)).toBeInTheDocument();
});
