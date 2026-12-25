import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import type { ParentActivity, ParentAssignment, ParentProgress, ParentReport } from "../../../types/parent";
import { ParentHomeLayout } from "./ParentHomeLayout";
import { ParentOverviewPage } from "./ParentOverviewPage";
import { ParentLearningPage } from "./ParentLearningPage";
import { ParentLessonPage } from "./ParentLessonPage";
import { ParentAssignmentPage } from "./ParentAssignmentPage";
import { ParentAssignmentsPage } from "./ParentAssignmentsPage";
import { ParentActivityPage } from "./ParentActivityPage";
import { ParentLinkPage } from "./ParentLinkPage";
import { dueInfo, practiceBreakdown } from "./insights";
import { artKind, learnState, lessonLine, topicGroups } from "./learning";

vi.mock("../api/parentApi", () => ({ parentApi: {
  children: vi.fn(), issueCode: vi.fn(), link: vi.fn(), unlink: vi.fn(),
  progress: vi.fn(), report: vi.fn(), assignments: vi.fn(), assignmentDetail: vi.fn(), skillHistory: vi.fn(),
} }));

// Fixtures are built at import time, so the clock must already be fixed here (beforeEach runs too late).
vi.hoisted(() => { vi.setSystemTime(new Date("2026-12-20T12:00:00.000Z")); });

const at = (daysAgo: number, hour = 18) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
const activity = (over: Partial<ParentActivity>): ParentActivity => ({
  kind: "PRACTICE", activityId: 1, title: "Cùng đếm quả táo", skillCodes: "NUM-01", correct: true, correctCount: null,
  totalCount: null, hintCount: 0, occurredAt: at(1), elapsedMs: 60000, aiSupportCount: 0, ...over,
});
const child = { studentId: 11, fullName: "Nguyễn Bảo An", gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" };
const skill = { skillCode: "NUM-01", skillName: "Đếm đến 10", masteryLevel: "DEVELOPING", masteryScore: 0.4,
  practiceAttempts: 3, practiceCorrect: 2, hintUses: 1, completedAssessments: 1, latestAssessmentCorrect: 3,
  latestAssessmentTotal: 5, latestAssessmentAt: at(2), aiSupportUses: 1,
  topicName: "Các số từ 0 đến 10", topicOrder: 1, lessonTitle: "Đếm đến 10", lessonOrder: 1 };
const activities = [
  activity({ activityId: 1, occurredAt: at(0, 0) }),
  activity({ activityId: 2, hintCount: 1, aiSupportCount: 1, occurredAt: at(1) }),
  activity({ activityId: 3, correct: false, occurredAt: at(1) }),
  activity({ kind: "ASSESSMENT", activityId: 4, title: "Kiểm tra đếm", correct: null, correctCount: 3, totalCount: 5, occurredAt: at(2) }),
];
const progress = (over: Partial<ParentProgress> = {}): ParentProgress => ({ studentId: 11, fullName: child.fullName,
  gradeName: "Lớp 1", from: "2026-12-01", to: "2026-12-07", skills: [skill], activities, assignments: [], ...over });
const report: ParentReport = { studentId: 11, from: "2026-12-01", to: "2026-12-07", practiceAttempts: 3, practiceCorrect: 2,
  practiceAccuracyPercent: 67, hintUses: 1, completedAssessments: 1, assessmentCorrect: 3, assessmentQuestions: 5,
  assessmentAccuracyPercent: 60, assignedWork: 2, completedWork: 1, studyTimeMs: 540000, skills: [], aiSupportUses: 1 };
const assignment = (over: Partial<ParentAssignment>): ParentAssignment => ({ assignmentId: 9, title: "Bài tập A",
  kind: "PRACTICE", status: "ASSIGNED", assignedAt: at(3), availableFrom: null, dueAt: at(-2), contentCount: 2, ...over });

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/parent" element={<ParentHomeLayout />}>
            <Route index element={<ParentOverviewPage />} />
            <Route path="learning" element={<ParentLearningPage />} />
            <Route path="learning/:skillCode" element={<ParentLessonPage />} />
            <Route path="assignments" element={<ParentAssignmentsPage />} />
            <Route path="assignments/:assignmentId" element={<ParentAssignmentPage />} />
            <Route path="activity" element={<ParentActivityPage />} />
            <Route path="link" element={<ParentLinkPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useRealTimers();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date("2026-12-20T12:00:00.000Z"));
  window.localStorage.clear();
  vi.mocked(parentApi.children).mockResolvedValue([child]);
  vi.mocked(parentApi.progress).mockResolvedValue(progress());
  vi.mocked(parentApi.report).mockResolvedValue(report);
  vi.mocked(parentApi.assignments).mockResolvedValue([
    assignment({}),
    assignment({ assignmentId: 10, title: "Kiểm tra B", kind: "ASSESSMENT", status: "COMPLETED", dueAt: at(1) }),
  ]);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });

describe("Parent home", () => {
  it("asks to link a child when none is linked", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([]);
    renderAt("/parent");
    expect(await screen.findByText("Chưa có tài khoản học sinh được liên kết")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Liên kết con" }).some((link) => link.getAttribute("href") === "/parent/link")).toBe(true);
  });

  it("summarises the week from real report and activities", async () => {
    renderAt("/parent");
    expect(await screen.findByRole("heading", { name: "Tuần này An học 3/7 ngày" })).toBeInTheDocument();
    expect(screen.getByText("1/2 đã xong")).toBeInTheDocument();
    expect(screen.getByText("9 phút")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /đúng\. Tự làm đúng: 1, Đúng nhờ gợi ý: 1, Chưa đúng: 1/ })).toBeInTheDocument();
    expect(screen.getByText("1 gợi ý, 1 lần hỏi trợ lý AI")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đếm đến 10\. Cần luyện thêm/ })).toHaveAttribute("href", "/parent/learning/NUM-01");
    expect(screen.getByText("Bài tập A")).toBeInTheDocument();
    expect(screen.queryByText("Kiểm tra B")).not.toBeInTheDocument();
    expect(parentApi.progress).toHaveBeenCalledWith(11, expect.any(String), expect.any(String));
  });

  it("does not refetch while a custom range is invalid", async () => {
    renderAt("/parent");
    await screen.findByRole("heading", { name: /Tuần này An/ });
    fireEvent.click(screen.getByRole("button", { name: "Tùy chọn" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Chọn ngày bắt đầu và ngày kết thúc.");
    const calls = vi.mocked(parentApi.report).mock.calls.length;
    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-12" } });
    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-11" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
    expect(parentApi.report).toHaveBeenCalledTimes(calls);
  });

  it("groups lessons by the topic the child sees and links each to its own page", async () => {
    vi.mocked(parentApi.progress).mockResolvedValue(progress({ skills: [skill,
      { ...skill, skillCode: "NUM-02", skillName: "Đọc số", lessonTitle: "Đọc số 0 đến 10", lessonOrder: 2, masteryLevel: "MASTERED", masteryScore: 1 },
      { ...skill, skillCode: "NUM-09", skillName: "Số tròn chục", lessonTitle: "Số tròn chục", topicName: "Chục và đơn vị", topicOrder: 2,
        masteryLevel: "NOT_STARTED", practiceAttempts: 0, completedAssessments: 0, latestAssessmentTotal: null }] }));
    renderAt("/parent/learning");
    expect(await screen.findByRole("heading", { name: "Các số từ 0 đến 10" })).toBeInTheDocument();
    expect(screen.getByText("2/2 bài đã học")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đọc số 0 đến 10\. Con làm rất tốt/ })).toHaveAttribute("href", "/parent/learning/NUM-02");
    expect(screen.getByText("Chục và đơn vị")).toBeInTheDocument();
    expect(screen.queryByText("NUM-01")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cần luyện thêm · 1/ }));
    expect(screen.queryByRole("link", { name: /Đọc số 0 đến 10/ })).not.toBeInTheDocument();
  });

  it("opens a lesson on its own page with recorded results", async () => {
    vi.mocked(parentApi.skillHistory).mockResolvedValue({ studentId: 11, skillCode: "NUM-01", skillName: "Đếm đến 10",
      currentMasteryLevel: "DEVELOPING", currentMasteryScore: 0.4, from: "2026-12-01", to: "2026-12-07",
      practice: [activities[0]], assessments: [activities[3]],
      masteryHistory: [{ sessionId: 4, completedAt: at(2), masteryLevel: "DEVELOPING", correctCount: 3, questionCount: 5, normalizedScore: 0.6 }] });
    renderAt("/parent/learning/NUM-01");
    expect(await screen.findByRole("heading", { name: "Đếm đến 10" })).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /60%, Đang phát triển/ })).toBeInTheDocument();
    expect(screen.getByText(/Cùng An luyện lại bài này/)).toBeInTheDocument();
    expect(parentApi.skillHistory).toHaveBeenCalledWith(11, "NUM-01", expect.any(String), expect.any(String));
    fireEvent.click(screen.getByRole("button", { name: "Luyện tập · 1" }));
    expect(screen.queryByText("Đúng 3/5 câu")).not.toBeInTheDocument();
  });

  it("lists what is still to do first and opens a finished item on its own page", async () => {
    vi.mocked(parentApi.assignmentDetail).mockResolvedValue({ ...assignment({ assignmentId: 10, title: "Kiểm tra B",
      kind: "ASSESSMENT", status: "COMPLETED" }), completedAt: at(1), contentTitles: ["Đếm số con mèo"],
      practiceAttempts: 0, practiceCorrect: 0, assessmentCorrect: 4, assessmentTotal: 5 });
    renderAt("/parent/assignments");
    expect(await screen.findByRole("link", { name: /Bài tập A/ })).toHaveAttribute("href", "/parent/assignments/9");
    expect(parentApi.assignmentDetail).not.toHaveBeenCalled();
    cleanup();
    renderAt("/parent/assignments/10");
    await waitFor(() => expect(parentApi.assignmentDetail).toHaveBeenCalledWith(11, 10));
    expect(await screen.findByText("4")).toBeInTheDocument();
    expect(screen.getByText("Đếm số con mèo")).toBeInTheDocument();
    expect(screen.getByText(/chưa chắc làm đúng hết/)).toBeInTheDocument();
  });

  it("gives every detail page a clear way back, even when it is opened directly", async () => {
    vi.mocked(parentApi.skillHistory).mockResolvedValue({ studentId: 11, skillCode: "NUM-01", skillName: "Đếm đến 10",
      currentMasteryLevel: "DEVELOPING", currentMasteryScore: 0.4, from: "2026-12-01", to: "2026-12-07",
      practice: [], assessments: [], masteryHistory: [] });
    renderAt("/parent/learning/NUM-01");
    expect(await screen.findByRole("link", { name: /Quay lại/ })).toHaveAttribute("href", "/parent/learning");
    cleanup();
    renderAt("/parent/learning/KHONG-CO");
    expect(await screen.findByText("Không tìm thấy bài học này")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Quay lại/ })).toHaveAttribute("href", "/parent/learning");
    cleanup();
    renderAt("/parent/assignments/9");
    expect(await screen.findByRole("link", { name: /Quay lại/ })).toHaveAttribute("href", "/parent/assignments");
  });

  it("returns to where the parent came from when the back button is used", async () => {
    renderAt("/parent");
    fireEvent.click(await screen.findByRole("link", { name: /Bài tập A/ }));
    fireEvent.click(await screen.findByRole("link", { name: /Quay lại/ }));
    expect(await screen.findByRole("region", { name: "Tóm tắt việc học" })).toBeInTheDocument();
  });

  it("leaves a detail page for the list when another child is chosen", async () => {
    vi.mocked(parentApi.children).mockResolvedValue([child, { ...child, studentId: 12, fullName: "Nguyễn Minh Khoa" }]);
    renderAt("/parent/learning/NUM-01");
    expect(await screen.findByRole("link", { name: /Quay lại/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Chọn con" }));
    fireEvent.click(screen.getByRole("button", { name: /Nguyễn Minh Khoa/ }));
    await waitFor(() => expect(screen.queryByRole("link", { name: /Quay lại/ })).not.toBeInTheDocument());
    expect(await screen.findByRole("heading", { name: /Khoa đang học gì/ })).toBeInTheDocument();
  });

  it("numbers repeated exercise names and explains a missing assignment in plain words", async () => {
    vi.mocked(parentApi.assignmentDetail).mockResolvedValueOnce({ ...assignment({ assignmentId: 9, title: "Cộng" }), completedAt: null,
      contentTitles: ["Cùng thêm vào", "Cùng thêm vào", "Đếm táo"], practiceAttempts: 0, practiceCorrect: 0, assessmentCorrect: null, assessmentTotal: null });
    renderAt("/parent/assignments/9");
    expect(await screen.findByText("Cùng thêm vào · bài 1")).toBeInTheDocument();
    expect(screen.getByText("Cùng thêm vào · bài 2")).toBeInTheDocument();
    expect(screen.getByText("Đếm táo")).toBeInTheDocument();
    cleanup();
    vi.mocked(parentApi.assignmentDetail).mockRejectedValueOnce(new Error("Assigned activity unavailable"));
    renderAt("/parent/assignments/404");
    expect(await screen.findByText("Không tìm thấy bài được giao này")).toBeInTheDocument();
    expect(screen.queryByText(/Assigned activity/)).not.toBeInTheDocument();
  });

  it("shows the learning log grouped by day with a kind filter", async () => {
    renderAt("/parent/activity");
    expect(await screen.findByText("Hôm nay")).toBeInTheDocument();
    expect(screen.getByText(/9 phút học/)).toBeInTheDocument();
    expect(screen.getByText(/3 lượt luyện, 2 đúng/)).toBeInTheDocument();
    expect(screen.getByText("Kiểm tra đếm")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("gridcell", { name: "20/12: 1 lượt" }));
    expect(screen.getByRole("button", { name: "Bỏ lọc ngày 20/12" })).toBeInTheDocument();
    expect(screen.queryByText("Kiểm tra đếm")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bỏ lọc ngày 20/12" }));
    fireEvent.click(screen.getByRole("button", { name: "Luyện tập · 3" }));
    expect(screen.queryByText("Kiểm tra đếm")).not.toBeInTheDocument();
  });

  it("shows a rejected link code and asks before unlinking", async () => {
    vi.mocked(parentApi.link).mockRejectedValue(new Error("Mã liên kết không hợp lệ hoặc đã hết hạn."));
    renderAt("/parent/link");
    fireEvent.change(await screen.findByLabelText("Mã liên kết"), { target: { value: "invalid-code" } });
    fireEvent.click(screen.getByRole("button", { name: /^Liên kết$/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("Mã liên kết không hợp lệ hoặc đã hết hạn.");
    fireEvent.click(await screen.findByRole("button", { name: /Hủy liên kết/ }));
    const confirm = screen.getByRole("alertdialog", { name: "Hủy liên kết với Nguyễn Bảo An?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Hủy" }));
    expect(parentApi.unlink).not.toHaveBeenCalled();
  });

  it("uses the Student two-tier header with one tab per parent task and a child menu", async () => {
    renderAt("/parent/assignments");
    await screen.findByRole("link", { name: /Bài tập A/ });
    const tabs = within(screen.getByRole("navigation", { name: "Điều hướng phụ huynh" }));
    for (const label of ["Tổng quan", "Việc học", "Bài được giao", "Hoạt động", "Gia đình"]) {
      expect(tabs.getByRole("link", { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(tabs.getByRole("link", { name: /Bài được giao/ })).toHaveAttribute("aria-current", "page");
    expect(tabs.getByRole("link", { name: /Bài được giao/ })).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: "Chọn con" }));
    expect(await screen.findByRole("button", { name: /Nguyễn Bảo An/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("link", { name: /Liên kết thêm con/ })).toHaveAttribute("href", "/parent/link");
  });

  it("tells the parent what needs attention in plain words", async () => {
    vi.mocked(parentApi.assignments).mockResolvedValue([assignment({ assignmentId: 12, title: "Bài trễ", dueAt: at(2) })]);
    renderAt("/parent");
    expect(await screen.findByText("1 bài đã đến hạn mà chưa xong")).toBeInTheDocument();
    expect(screen.getByText(/Nhắc An làm trước: Bài trễ/)).toBeInTheDocument();
  });
});

describe("Parent insights", () => {
  it("splits graded practice into alone, with hint and not yet", () => {
    expect(practiceBreakdown(activities)).toEqual({ alone: 1, withHint: 1, wrong: 1, graded: 3 });
  });

  it("marks assignments due within two days for a gentle reminder", () => {
    const dueTomorrow = new Date();
    dueTomorrow.setDate(dueTomorrow.getDate() + 1);
    expect(dueInfo({ dueAt: dueTomorrow.toISOString(), status: "ASSIGNED" }).soon).toBe(true);
  });

  it("labels practice-only lessons as practising, never as not started", () => {
    const practiceOnly = { ...skill, masteryLevel: "NOT_STARTED", practiceAttempts: 3, completedAssessments: 0, latestAssessmentTotal: null };
    expect(learnState(practiceOnly)).toMatchObject({ key: "practice", label: "Đang luyện tập", stars: 0 });
    expect(lessonLine(practiceOnly)).toBe("Luyện đúng 2/3 lượt");
    expect(learnState({ ...practiceOnly, practiceAttempts: 0 }).key).toBe("new");
  });

  it("orders topics and lessons like the curriculum and counts only started lessons", () => {
    const groups = topicGroups([
      { ...skill, skillCode: "B", topicName: "Chủ đề hai", topicOrder: 2, lessonOrder: 1 },
      { ...skill, skillCode: "A2", lessonOrder: 2 },
      { ...skill, skillCode: "A1", lessonOrder: 1 },
      { ...skill, skillCode: "A3", lessonOrder: 3, masteryLevel: "NOT_STARTED", practiceAttempts: 0, completedAssessments: 0 },
    ]);
    expect(groups.map((group) => group.name)).toEqual(["Các số từ 0 đến 10", "Chủ đề hai"]);
    expect(groups[0].started.map((item) => item.skillCode)).toEqual(["A1", "A2"]);
    expect(groups[0].total).toBe(3);
  });

  it("picks the Student illustration from what the lesson is about", () => {
    expect(artKind("Cộng trong phạm vi 10")).toBe("add");
    expect(artKind("Phép trừ")).toBe("sub");
    expect(artKind("So sánh hai số")).toBe("compare");
    expect(artKind("Đếm đồ vật")).toBe("count");
  });
});
