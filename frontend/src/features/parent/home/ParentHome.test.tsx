import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import type { ParentActivity, ParentAssignment, ParentProgress, ParentReport } from "../../../types/parent";
import { ParentHomeLayout } from "./ParentHomeLayout";
import { ParentOverviewPage } from "./ParentOverviewPage";
import { ParentSkillsPage } from "./ParentSkillsPage";
import { ParentAssignmentsPage } from "./ParentAssignmentsPage";
import { ParentActivityPage } from "./ParentActivityPage";
import { ParentLinkPage } from "./ParentLinkPage";
import { activityBars, dueInfo, practiceBreakdown, skillStatus, skillSummary } from "./insights";

vi.mock("../api/parentApi", () => ({ parentApi: {
  children: vi.fn(), issueCode: vi.fn(), link: vi.fn(), unlink: vi.fn(),
  progress: vi.fn(), report: vi.fn(), assignments: vi.fn(), assignmentDetail: vi.fn(), skillHistory: vi.fn(),
} }));

const at = (daysAgo: number, hour = 18) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
const activity = (over: Partial<ParentActivity>): ParentActivity => ({
  kind: "PRACTICE", activityId: 1, title: "Cùng đếm quả táo", skillCodes: "NUM-01", correct: true, correctCount: null,
  totalCount: null, hintCount: 0, occurredAt: at(1), elapsedMs: 60000, aiSupportCount: 0, ...over,
});
const child = { studentId: 11, fullName: "Nguyễn Bảo An", gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" };
const skill = { skillCode: "NUM-01", skillName: "Đếm đến 10", masteryLevel: "DEVELOPING", masteryScore: 0.4,
  practiceAttempts: 3, practiceCorrect: 2, hintUses: 1, completedAssessments: 1, latestAssessmentCorrect: 3,
  latestAssessmentTotal: 5, latestAssessmentAt: at(2), aiSupportUses: 1 };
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
            <Route path="skills" element={<ParentSkillsPage />} />
            <Route path="assignments" element={<ParentAssignmentsPage />} />
            <Route path="activity" element={<ParentActivityPage />} />
            <Route path="link" element={<ParentLinkPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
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
    expect(screen.getByText("1/2 đã nộp")).toBeInTheDocument();
    expect(screen.getByText("9 phút")).toBeInTheDocument();
    const donut = screen.getByRole("img", { name: /đúng\. Tự làm đúng: 1, Đúng nhờ gợi ý: 1, Chưa đúng: 1/ });
    expect(donut).toBeInTheDocument();
    expect(screen.getByText("1 gợi ý, 1 lần hỏi trợ lý AI")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Đếm đến 10" })).toHaveLength(2);
    expect(screen.getByText("Bài tập A")).toBeInTheDocument();
    expect(screen.queryByText("Kiểm tra B")).not.toBeInTheDocument();
    expect(parentApi.progress).toHaveBeenCalledWith(11, expect.any(String), expect.any(String));
  });

  it("lets a parent tap a banner cat for a data-based message", async () => {
    renderAt("/parent");
    await screen.findByRole("heading", { name: "Tuần này An học 3/7 ngày" });
    fireEvent.click(screen.getByRole("button", { name: "Mèo 1, bấm để nghe lời nhắn" }));
    expect(screen.getByRole("status")).toHaveTextContent("Tuần này An học 3/7 ngày");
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

  it("opens one skill's history with recorded Mastery", async () => {
    vi.mocked(parentApi.skillHistory).mockResolvedValue({ studentId: 11, skillCode: "NUM-01", skillName: "Đếm đến 10",
      currentMasteryLevel: "DEVELOPING", currentMasteryScore: 0.4, from: "2026-12-01", to: "2026-12-07",
      practice: [activities[0]], assessments: [activities[3]],
      masteryHistory: [{ sessionId: 4, completedAt: at(2), masteryLevel: "DEVELOPING", correctCount: 3, questionCount: 5, normalizedScore: 0.6 }] });
    renderAt("/parent/skills?skill=NUM-01");
    const detail = await screen.findByRole("region", { name: "Lịch sử Đếm đến 10" });
    expect(await within(detail).findByRole("img", { name: /60%, Đang phát triển/ })).toBeInTheDocument();
    expect(within(detail).getByText("Đúng 3/5 câu")).toBeInTheDocument();
    expect(parentApi.skillHistory).toHaveBeenCalledWith(11, "NUM-01", expect.any(String), expect.any(String));
    fireEvent.click(within(detail).getByRole("button", { name: "Luyện tập · 1" }));
    expect(within(detail).queryByText("Đúng 3/5 câu")).not.toBeInTheDocument();
  });

  it("explains that assessment sets mastery and shows the current cap in parent wording", async () => {
    vi.mocked(parentApi.progress).mockResolvedValue(progress({ skills: [{
      ...skill, skillCode: "NUM-12", masteryLevel: "NEARLY_MASTERED", completedAssessments: 1,
      latestAssessmentCorrect: 3, latestAssessmentTotal: 5,
    }] }));
    renderAt("/parent/skills");
    expect(await screen.findByText("Luyện tập giúp con học thêm. Mức thành thạo được xác định từ bài kiểm tra.")).toBeInTheDocument();
    expect(await screen.findByText("Bài kiểm tra hiện tại chỉ cho hệ thống xác nhận tối đa mức Gần thành thạo.")).toBeInTheDocument();
    expect(screen.queryByText("NUM-12")).not.toBeInTheDocument();
  });

  it("groups assigned work by status and loads only the opened detail", async () => {
    vi.mocked(parentApi.assignmentDetail).mockResolvedValue({ ...assignment({ assignmentId: 10, title: "Kiểm tra B",
      kind: "ASSESSMENT", status: "COMPLETED" }), completedAt: at(1), contentTitles: ["Đếm số con mèo"],
      practiceAttempts: 0, practiceCorrect: 0, assessmentCorrect: 4, assessmentTotal: 5 });
    renderAt("/parent/assignments");
    expect(await screen.findByRole("button", { name: /Bài tập A/ })).toBeInTheDocument();
    expect(parentApi.assignmentDetail).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Kiểm tra B/ }));
    await waitFor(() => expect(parentApi.assignmentDetail).toHaveBeenCalledWith(11, 10));
    expect(await screen.findByText("Đúng 4/5 câu")).toBeInTheDocument();
    expect(screen.getByText(/Đếm số con mèo/)).toBeInTheDocument();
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

  it("shows a sidebar cat immediately and speaks a page-specific line when tapped", async () => {
    renderAt("/parent/assignments");
    await screen.findByRole("button", { name: /Bài tập A/ });
    expect(document.querySelector(".ph-cat-up img")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bấm để mèo nhắn lời khuyên" }));
    expect(screen.getByText(/đã xong 1\/2 bài/)).toBeInTheDocument();
  });

  it("changes the sidebar cat every nine seconds", async () => {
    renderAt("/parent");
    await screen.findByRole("heading", { name: /Tuần này An/ });
    const first = document.querySelector(".ph-cat-up img")?.getAttribute("src");
    act(() => { vi.advanceTimersByTime(9000); });
    expect(document.querySelector(".ph-cat-up img")?.getAttribute("src")).not.toBe(first);
  });

  it("puts on a cap and teaches after 40 seconds without input", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAt("/parent/activity");
    await screen.findByText("Hôm nay");
    act(() => { vi.advanceTimersByTime(40_500); });
    expect(screen.getByText(/càng cam đậm/)).toBeInTheDocument();
  });
});

describe("Parent insights", () => {
  it("splits graded practice into alone, with hint and not yet", () => {
    expect(practiceBreakdown(activities)).toEqual({ alone: 1, withHint: 1, wrong: 1, graded: 3 });
  });

  it("groups long ranges by week", () => {
    expect(activityBars([], "2026-01-01", "2026-01-07")).toHaveLength(7);
    expect(activityBars([], "2026-01-01", "2026-03-01")).toHaveLength(9);
  });

  it("marks assignments due within two days for a gentle reminder", () => {
    const dueTomorrow = new Date();
    dueTomorrow.setDate(dueTomorrow.getDate() + 1);
    expect(dueInfo({ dueAt: dueTomorrow.toISOString(), status: "ASSIGNED" }).soon).toBe(true);
  });

  it("labels practice-only skills without calling them not started", () => {
    const practiceOnly = { ...skill, masteryLevel: "NOT_STARTED", practiceAttempts: 3, completedAssessments: 0, latestAssessmentTotal: null };
    expect(skillStatus(practiceOnly)).toBe("Đã luyện 3 lượt, chưa làm bài kiểm tra");
    expect(skillSummary(practiceOnly)).toBe("Đúng 2/3 lượt luyện tập");
  });
});
