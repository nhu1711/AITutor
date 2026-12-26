import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Navigate, Route, Routes } from "react-router-dom";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client";

vi.hoisted(() => {
  vi.stubEnv("VITE_API_MODE", "real");
});
vi.mock("../../app/auth", () => ({
  useAuth: () => ({ profile: { id: 7, username: "student" } }),
}));
vi.mock("./api", () => ({
  studentProfileApi: {
    account: vi.fn(),
    history: vi.fn(),
    practice: vi.fn(),
    assessment: vi.fn(),
    skills: vi.fn(),
    skillHistory: vi.fn(),
  },
}));

import {
  lessonPath,
  StudentPersonalInfoPage,
  StudentProfileLayout,
  StudentProgressPage,
  StudentResultsPage,
  StudentSkillProgressPage,
} from "./StudentProfilePages";
import { studentProfileApi } from "./api";

const mockedApi = vi.mocked(studentProfileApi);

beforeEach(() => {
  mockedApi.account.mockResolvedValue({
    username: "student",
    fullName: "Bé Minh",
    gradeName: "Lớp 1",
    classroom: "1A",
  });
  mockedApi.history.mockResolvedValue({
    items: [
      {
        kind: "ASSESSMENT",
        id: 4,
        gradeNumber: 1,
        gradeName: "Lớp 1",
        subjectCode: "MATH",
        subjectName: "Toán",
        topicCode: "TOP-NUM10",
        topicName: "Các số từ 0 đến 10",
        lessonCode: "L-NUM-COUNT",
        lessonTitle: "Đếm số",
        skillCode: "NUM-01",
        title: "Kiểm tra",
        completedAt: "2026-12-03T10:00:00Z",
        correct: null,
        correctCount: 4,
        totalCount: 5,
      },
      {
        kind: "PRACTICE",
        id: 9,
        gradeNumber: 1,
        gradeName: "Lớp 1",
        subjectCode: "MATH",
        subjectName: "Toán",
        topicCode: "TOP-NUM10",
        topicName: "Các số từ 0 đến 10",
        lessonCode: "L-NUM-COUNT",
        lessonTitle: "Đếm số",
        skillCode: "NUM-01",
        title: "Đếm quả táo",
        completedAt: "2026-12-03T09:00:00Z",
        correct: true,
        correctCount: null,
        totalCount: null,
        attemptCount: 2,
        correctAttemptCount: 1,
      },
    ],
    hasMore: false,
  });
  mockedApi.practice.mockResolvedValue({
    gradeName: "Lớp 1",
    subjectName: "Toán",
    topicName: "Các số từ 0 đến 10",
    lessonTitle: "Đếm số",
    title: "Đếm quả táo",
    instruction: "Đếm số quả táo trên màn hình.",
    answerText: "3",
    correct: true,
    hintCount: 0,
    completedAt: "2026-12-03T09:00:00Z",
    attemptCount: 2,
    correctAttemptCount: 1,
    attempts: [
      {
        id: 9,
        attemptNumber: 2,
        answerText: "3",
        correct: true,
        hintCount: 0,
        completedAt: "2026-12-03T09:00:00Z",
      },
      {
        id: 8,
        attemptNumber: 1,
        answerText: "2",
        correct: false,
        hintCount: 1,
        completedAt: "2026-12-03T08:50:00Z",
      },
    ],
  });
  mockedApi.assessment.mockResolvedValue({
    gradeName: "Lớp 1",
    subjectName: "Toán",
    topicName: "Các số từ 0 đến 10",
    title: "Kiểm tra",
    lessonTitle: "Đếm số",
    skillName: "Đếm đối tượng trong phạm vi 10",
    completedAt: "2026-12-03T10:00:00Z",
    correctCount: 4,
    totalCount: 5,
    recordedMastery: "MASTERED",
    snapshotAvailable: true,
  });
  mockedApi.skills.mockResolvedValue([
    {
      gradeNumber: 1,
      gradeName: "Lớp 1",
      subjectCode: "MATH",
      subjectName: "Toán",
      topicCode: "TOP-NUM10",
      topicName: "Các số từ 0 đến 10",
      lessonCode: "L-NUM-COUNT",
      lessonTitle: "Đếm số",
      skillCode: "NUM-01",
      skillName: "Đếm đối tượng trong phạm vi 10",
      recordedMastery: null,
      lastAssessedAt: null,
      practiceCount: 1,
      inProgress: true,
      latestCorrect: null,
      latestTotal: null,
      latestCompletedAt: null,
      snapshotAvailable: false,
      hasSnapshotHistory: false,
    },
    {
      gradeNumber: 1,
      gradeName: "Lớp 1",
      subjectCode: "MATH",
      subjectName: "Toán",
      topicCode: "TOP-OPS10",
      topicName: "Phép cộng, trừ trong phạm vi 10",
      lessonCode: "L-OPS-01",
      lessonTitle: "Gộp hai nhóm",
      skillCode: "OPS-01",
      skillName: "Gộp số lượng trong phạm vi 10",
      recordedMastery: "NEARLY_MASTERED",
      lastAssessedAt: "2026-12-03T08:00:00Z",
      practiceCount: 3,
      inProgress: false,
      latestCorrect: 4,
      latestTotal: 5,
      latestCompletedAt: "2026-12-03T08:00:00Z",
      snapshotAvailable: true,
      hasSnapshotHistory: true,
    },
  ]);
  mockedApi.skillHistory.mockResolvedValue({
    items: [
      {
        completedAt: "2026-12-03T10:00:00Z",
        correctCount: 5,
        totalCount: 5,
        recordedMastery: "MASTERED",
        snapshotAvailable: true,
      },
      {
        completedAt: "2026-12-02T10:00:00Z",
        correctCount: 3,
        totalCount: 5,
        recordedMastery: "NEARLY_MASTERED",
        snapshotAvailable: true,
      },
    ],
    hasMore: false,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
afterAll(() => vi.unstubAllEnvs());

function view(route: string) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/student/profile" element={<StudentProfileLayout />}>
            <Route index element={<Navigate to="info" replace />} />
            <Route path="info" element={<StudentPersonalInfoPage />} />
            <Route path="results" element={<StudentResultsPage />} />
            <Route path="progress" element={<StudentProgressPage />} />
            <Route path="progress/:code" element={<StudentSkillProgressPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("redirects /student/profile to personal information and displays real account details", async () => {
  view("/student/profile");
  expect(await screen.findByText("Bé Minh")).toBeInTheDocument();
  expect(screen.getByText("Lớp: 1A")).toBeInTheDocument();
  expect(screen.getByText("Giáo viên: Chưa có thông tin")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Thông tin cá nhân" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("pairs each classroom with its teacher when student joins multiple classrooms", async () => {
  vi.mocked(studentProfileApi.account).mockResolvedValueOnce({
    username: "student1",
    fullName: "Bé Minh",
    gradeName: "Lớp 1",
    classroom: "Hoa Mai, Hoa Sen",
    teacherName: "Cô Nguyễn Thị Lan, Thầy Trần Văn Minh",
    classrooms: [
      { classroomName: "Hoa Mai", teacherName: "Cô Nguyễn Thị Lan" },
      { classroomName: "Hoa Sen", teacherName: "Thầy Trần Văn Minh" },
    ],
  });
  view("/student/profile/info");
  expect(await screen.findByText("2 lớp")).toBeInTheDocument();
  expect(screen.getByText("Hoa Mai")).toBeInTheDocument();
  expect(screen.getByText("Cô Nguyễn Thị Lan")).toBeInTheDocument();
  expect(screen.getByText("Hoa Sen")).toBeInTheDocument();
  expect(screen.getByText("Thầy Trần Văn Minh")).toBeInTheDocument();
});

it("shows curriculum context and completed assessment summary without revealing answers", async () => {
  view("/student/profile/results");
  expect(
    await screen.findByText("Phạm vi đang xem: Lớp 1 · Toán"),
  ).toBeInTheDocument();
  const itemButton = await screen.findByRole("button", { name: /Kiểm tra/ });
  expect(itemButton).toHaveTextContent("Lớp 1 · Toán");
  expect(itemButton).toHaveTextContent("Các số từ 0 đến 10");

  fireEvent.click(itemButton);
  expect(
    await screen.findByText("Chi tiết đáp án chưa được công bố."),
  ).toBeInTheDocument();
  expect(screen.getByText(/Đã thành thạo/)).toBeInTheDocument();
  expect(screen.getByText(/Bài học:/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Đóng chi tiết bài làm" }));
  expect(
    screen.queryByText("Chi tiết đáp án chưa được công bố."),
  ).not.toBeInTheDocument();
});

it("lists every question of a finished test with what the student chose and whether it was right", async () => {
  mockedApi.assessment.mockResolvedValueOnce({
    gradeName: "Lớp 1",
    subjectName: "Toán",
    topicName: "Các số từ 0 đến 10",
    title: "Kiểm tra",
    lessonTitle: "Đếm số",
    skillName: "Đếm đối tượng trong phạm vi 10",
    completedAt: "2026-12-03T10:00:00Z",
    correctCount: 1,
    totalCount: 2,
    recordedMastery: "DEVELOPING",
    snapshotAvailable: true,
    questions: [
      {
        title: "Cùng đếm con cá", answerText: "6", correct: true,
        question: { type: "MULTIPLE_CHOICE", instruction: "Có bao nhiêu con cá?", options: [{ id: "a", label: "5" }, { id: "b", label: "6" }] },
        answer: { type: "MULTIPLE_CHOICE", optionId: "b" },
      },
      { title: "Kéo đồ vật vào khay", answerText: "Đã chuyển 10 đồ vật", correct: false },
    ],
  });
  view("/student/profile/results");
  fireEvent.click(await screen.findByRole("button", { name: /Kiểm tra/ }));
  expect(await screen.findByText("Từng câu trong bài (2 câu)")).toBeInTheDocument();
  expect(screen.getByText("Câu 1: Cùng đếm con cá")).toBeInTheDocument();
  expect(screen.getByText("Em chọn: 6")).toBeInTheDocument();
  expect(screen.getByText("Câu 2: Kéo đồ vật vào khay")).toBeInTheDocument();
  expect(screen.getByText("Em chọn: Đã chuyển 10 đồ vật")).toBeInTheDocument();
  expect(screen.getAllByText("Chưa đúng").length).toBeGreaterThan(0);
  // A question with its content opens to the picture and the child's own choice; the answer key is never shown.
  fireEvent.click(screen.getByRole("button", { name: /Câu 1: Cùng đếm con cá/ }));
  expect(await screen.findByText("Có bao nhiêu con cá?")).toBeInTheDocument();
  expect(screen.getByText("Em đã trả lời")).toBeInTheDocument();
  expect(screen.queryByText("Đáp án")).not.toBeInTheDocument();
  // One without stored content stays a plain row.
  expect(screen.queryByRole("button", { name: /Câu 2:/ })).not.toBeInTheDocument();
  expect(screen.queryByText("Chi tiết đáp án chưa được công bố.")).not.toBeInTheDocument();
});

it("shows completed practice progression timeline and handles inaccessible (404) results safely", async () => {
  view("/student/profile/results");
  const practiceCard = await screen.findByRole("button", { name: /Đếm quả táo/ });
  expect(practiceCard).toHaveTextContent("Đã làm 2 lượt · Đúng");
  fireEvent.click(practiceCard);
  expect(await screen.findByText(/Em đã trả lời:/)).toBeInTheDocument();
  expect(screen.getByText("Đã dùng 0 gợi ý")).toBeInTheDocument();
  expect(screen.getByText("Diễn biến các lần làm (2 lượt)")).toBeInTheDocument();
  expect(
    screen.getByText("Em đã tiến bộ và làm đúng sau khi luyện lại!"),
  ).toBeInTheDocument();
  expect(screen.getByText("Trả lời: 2")).toBeInTheDocument();
  expect(screen.getByText("Trả lời: 3")).toBeInTheDocument();

  mockedApi.assessment.mockRejectedValueOnce(new ApiError("Not found", 404));
  fireEvent.click(screen.getByRole("button", { name: /Kiểm tra/ }));
  expect(
    await screen.findByText(
      "Không tìm thấy hoặc em không có quyền xem bài làm này.",
    ),
  ).toBeInTheDocument();
});

it("opens a practice question to its picture and the answer chosen on each try", async () => {
  const question = { type: "MULTIPLE_CHOICE", instruction: "Có bao nhiêu quả táo?", options: [{ id: "a", label: "2" }, { id: "b", label: "3" }] };
  mockedApi.practice.mockResolvedValueOnce({
    gradeName: "Lớp 1", subjectName: "Toán", topicName: "Các số từ 0 đến 10", lessonTitle: "Đếm số",
    title: "Đếm quả táo", instruction: "Đếm rồi chọn.", answerText: "3", correct: true, hintCount: 0,
    completedAt: "2026-12-03T10:00:00Z", attemptCount: 2, correctAttemptCount: 1, question,
    answer: { type: "MULTIPLE_CHOICE", optionId: "b" },
    attempts: [
      { id: 2, attemptNumber: 2, answerText: "3", correct: true, hintCount: 0, completedAt: "2026-12-03T10:00:00Z", answer: { type: "MULTIPLE_CHOICE", optionId: "b" } },
      { id: 1, attemptNumber: 1, answerText: "2", correct: false, hintCount: 1, completedAt: "2026-12-02T10:00:00Z", answer: { type: "MULTIPLE_CHOICE", optionId: "a" } },
    ],
  });
  view("/student/profile/results");
  fireEvent.click(await screen.findByRole("button", { name: /Đếm quả táo/ }));
  expect(await screen.findByText(/Em đã trả lời:/)).toBeInTheDocument();
  // Latest try plus one toggle per try in the timeline.
  const toggles = screen.getAllByRole("button", { name: /Xem hình câu hỏi/ });
  expect(toggles).toHaveLength(3);
  fireEvent.click(toggles[0]);
  expect(await screen.findByText("Có bao nhiêu quả táo?")).toBeInTheDocument();
  expect(screen.getByText("Em đã trả lời")).toBeInTheDocument();
  expect(screen.queryByText("Đáp án")).not.toBeInTheDocument();
});

it("labels legacy completed assessment sessions without fabricating mastery", async () => {
  mockedApi.assessment.mockResolvedValueOnce({
    gradeName: "Lớp 1",
    subjectName: "Toán",
    topicName: "Các số từ 0 đến 10",
    title: "Kiểm tra cũ",
    lessonTitle: "Đếm số",
    skillName: "Đếm đối tượng trong phạm vi 10",
    completedAt: "2026-11-01T10:00:00Z",
    correctCount: 3,
    totalCount: 5,
    recordedMastery: null,
    snapshotAvailable: false,
  });
  view("/student/profile/results");
  fireEvent.click(await screen.findByRole("button", { name: /Kiểm tra/ }));
  expect(
    await screen.findByText("Bài làm cũ có thông tin giới hạn."),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Kết quả ghi nhận:/)).not.toBeInTheDocument();
});

it("filters results by type, grade, topic, and lesson with pagination and sidebar active state", async () => {
  mockedApi.history.mockResolvedValueOnce({
    items: [
      {
        kind: "ASSESSMENT",
        id: 4,
        gradeNumber: 1,
        gradeName: "Lớp 1",
        subjectName: "Toán",
        topicCode: "TOP-NUM10",
        topicName: "Các số từ 0 đến 10",
        lessonTitle: "Đếm số",
        title: "Kiểm tra",
        completedAt: "2026-12-03T10:00:00Z",
        correct: null,
        correctCount: 4,
        totalCount: 5,
      },
    ],
    hasMore: true,
  });
  view("/student/profile/results");
  await screen.findByRole("button", { name: /Đếm số/ });

  fireEvent.click(screen.getByRole("button", { name: /Trang tiếp/ }));
  expect(mockedApi.history).toHaveBeenCalledWith("ALL", 1);

  fireEvent.change(screen.getByLabelText("Chọn bài"), {
    target: { value: "PRACTICE" },
  });
  expect(
    await screen.findByRole("link", { name: "Kết quả bài làm" }),
  ).toHaveAttribute("aria-current", "page");
  expect(mockedApi.history).toHaveBeenCalledWith("PRACTICE", 0);

  fireEvent.change(await screen.findByLabelText("Khối lớp"), {
    target: { value: "1" },
  });
  expect(mockedApi.history).toHaveBeenCalledWith("PRACTICE", 0, {
    grade: 1,
    subject: undefined,
    topic: undefined,
    skill: undefined,
  });

  fireEvent.change(await screen.findByLabelText("Môn học"), {
    target: { value: "MATH" },
  });
  expect(mockedApi.history).toHaveBeenCalledWith("PRACTICE", 0, {
    grade: 1,
    subject: "MATH",
    topic: undefined,
    skill: undefined,
  });

  fireEvent.change(await screen.findByLabelText("Chủ đề"), {
    target: { value: "TOP-NUM10" },
  });
  expect(mockedApi.history).toHaveBeenCalledWith("PRACTICE", 0, {
    grade: 1,
    subject: "MATH",
    topic: "TOP-NUM10",
    skill: undefined,
  });

  fireEvent.change(await screen.findByLabelText("Bài học"), {
    target: { value: "NUM-01" },
  });
  expect(mockedApi.history).toHaveBeenCalledWith("PRACTICE", 0, {
    grade: 1,
    subject: "MATH",
    topic: "TOP-NUM10",
    skill: "NUM-01",
  });
});

it("shows empty state and retryable error state on results page", async () => {
  mockedApi.history.mockRejectedValueOnce(new Error("Network error"));
  view("/student/profile/results");
  expect(
    await screen.findByText("Chưa tải được dữ liệu. Em hãy thử lại nhé."),
  ).toBeInTheDocument();

  mockedApi.history.mockResolvedValueOnce({ items: [], hasMore: false });
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(
    await screen.findByText("Em chưa có bài làm hoàn thành."),
  ).toBeInTheDocument();
});

it("organizes progress by grade, subject, collapsible topic, and visual progress bars without inventing mastery", async () => {
  view("/student/profile/progress");
  expect(
    await screen.findByText("Phạm vi đang xem: Lớp 1 · Toán"),
  ).toBeInTheDocument();
  expect(screen.getByText("Tiến độ hoàn thành (Lớp 1 · Toán)")).toBeInTheDocument();
  expect(screen.getByText("Phân bố mức ghi nhận theo kỹ năng")).toBeInTheDocument();
  expect(screen.getByText("2/2 bài (100%)")).toBeInTheDocument();
  expect(screen.getByText("1/2 kỹ năng (50%)")).toBeInTheDocument();
  expect(screen.getByText("Mức 2/3")).toBeInTheDocument();
  expect(screen.getByText("Bài 1: Đếm số")).toBeInTheDocument();
  expect(screen.getAllByText("Chưa đủ dữ liệu").length).toBeGreaterThan(0);
  expect(screen.getByText(/Đang làm bài đánh giá/)).toBeInTheDocument();
  expect(screen.getByText("Đang thực hiện")).toBeInTheDocument();

  // Filter down to a single topic
  fireEvent.change(screen.getByLabelText("Chủ đề"), {
    target: { value: "TOP-OPS10" },
  });
  expect(screen.queryByText("Bài 1: Đếm số")).not.toBeInTheDocument();
  expect(screen.getByText("Bài 1: Gộp hai nhóm")).toBeInTheDocument();
});

it("shows curriculum breadcrumb and score trend on skill detail and survives history failure", async () => {
  view("/student/profile/progress/NUM-01");
  expect(
    await screen.findByRole("heading", { name: "Đếm đối tượng trong phạm vi 10" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Lớp 1 · Toán")).toBeInTheDocument();
  expect(screen.getByText("Các số từ 0 đến 10")).toBeInTheDocument();
  expect(
    await screen.findByText(
      "Số câu đúng trong từng bài, không phải điểm thành thạo.",
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Tiếp tục luyện tập" }),
  ).toHaveAttribute("href", "/student/lessons/lesson-num-count/practice");

  cleanup();
  mockedApi.skillHistory.mockRejectedValueOnce(new Error("History down"));
  view("/student/profile/progress/NUM-01");
  expect(
    await screen.findByRole("heading", { name: "Đếm đối tượng trong phạm vi 10" }),
  ).toBeInTheDocument();
  expect(
    await screen.findByText("Chưa tải được dữ liệu. Em hãy thử lại nhé."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Tiếp tục luyện tập" }),
  ).toBeInTheDocument();
});

it("does not invent a trend chart when fewer than two valid snapshots exist", async () => {
  mockedApi.skillHistory.mockResolvedValueOnce({
    items: [
      {
        completedAt: "2026-12-03T10:00:00Z",
        correctCount: 4,
        totalCount: 5,
        recordedMastery: null,
        snapshotAvailable: false,
      },
    ],
    hasMore: false,
  });
  view("/student/profile/progress/NUM-01");
  expect(
    await screen.findByText("Bài làm cũ có thông tin giới hạn"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Chưa đủ kết quả để xem thay đổi theo thời gian."),
  ).toBeInTheDocument();
});

it("maps all 25 active backend lesson codes to valid learning routes", () => {
  expect(lessonPath("L-NUM-COUNT")).toBe("lesson-num-count");
  expect(lessonPath("LESSON-NUM-READ")).toBe("lesson-num-read");
  expect(lessonPath("LESSON-NUM-WRITE")).toBe("lesson-num-write");
  expect(lessonPath("L-NUM-ORDER")).toBe("lesson-num-order");
  for (let i = 5; i <= 16; i++) {
    const suffix = String(i).padStart(2, "0");
    expect(lessonPath(`L-NUM-${suffix}`)).toBe(`lesson-num-${suffix}`);
  }
  for (let i = 1; i <= 9; i++) {
    const suffix = String(i).padStart(2, "0");
    expect(lessonPath(`L-OPS-${suffix}`)).toBe(`lesson-ops-${suffix}`);
  }
});
