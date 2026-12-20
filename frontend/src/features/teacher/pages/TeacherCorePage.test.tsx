import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../api/client";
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
    materialPreview: vi.fn(),
    assignments: vi.fn(),
    assignmentStatus: vi.fn(),
    classProgress: vi.fn(),
    studentLearning: vi.fn(),
    createAssignment: vi.fn(),
    createAssessment: vi.fn(),
    updatePracticeAssignment: vi.fn(),
    closeAssignment: vi.fn(),
    difficultyGroups: vi.fn(),
  },
}));

vi.mock("../campus/TeacherClassContext", () => ({
  useTeacherCampus: () => ({ classId: 10, setClassId: vi.fn(), pendingApproval: false }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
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

function renderCampusStudentsPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TeacherCorePage section="students" />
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
    vi.mocked(teacherApi.assignmentStatus).mockResolvedValue([]);
  vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 10, students: [] });
  vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([]);
}

function assignedPractice() {
  return {
    id: 91, classroomId: 10, title: "Bài NUM-01", description: "Làm cẩn thận",
    kind: "PRACTICE" as const, status: "PUBLISHED", assignedAt: "2026-12-13T08:00:00Z",
    availableFrom: null, dueAt: null, contentIds: [101], studentIds: [42],
  };
}

describe("TeacherCorePage", () => {
  it("loads overdue assignment details only after opening the attention filter", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.assignments).mockResolvedValue([{
      ...assignedPractice(),
      dueAt: "2020-01-01T00:00:00Z",
    }]);

    renderCampusStudentsPage();

    expect(await screen.findByRole("button", { name: /Mở hồ sơ học tập của Bé An/ })).toBeInTheDocument();
    expect(teacherApi.assignmentStatus).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cần chú ý" }));
    await waitFor(() => expect(teacherApi.assignmentStatus).toHaveBeenCalledWith(91));
  });

  it("fills assignment recipients from a detected difficulty group of the class", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.students).mockResolvedValue([
      { id: 42, username: "be_an", fullName: "Bé An", gradeId: null },
      { id: 43, username: "be_binh", fullName: "Bé Bình", gradeId: null },
    ]);
    vi.mocked(teacherApi.difficultyGroups).mockResolvedValue([{
      lessonId: 7, lessonCode: "L-NUM-01", lessonTitle: "Các số từ 0 đến 10",
      errorCode: "OBJECT_SELECTION_INCOMPLETE", errorName: "Chọn thiếu đối tượng",
      patternStatus: "STABLE_PATTERN", skillCodes: ["NUM-01"], occurrences: 3,
      students: [{ studentId: 43, fullName: "Bé Bình", attemptCount: 2, occurrences: 3,
        lastObservedAt: "2026-12-03T10:00:00Z" }],
    }]);
    renderPage();

    expect(await screen.findByText("Lớp 1A")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Giao bài/ }));
    const groupSelect = await screen.findByRole("combobox", { name: /nhóm khó khăn/ });
    fireEvent.change(groupSelect, { target: { value: "7:OBJECT_SELECTION_INCOMPLETE" } });

    expect(screen.getByRole("checkbox", { name: /Bé Bình/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Bé An/ })).not.toBeChecked();
    expect(screen.getByText(/Người nhận \(1\/2 học sinh\)/)).toBeInTheDocument();
  });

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

  it("shows live student progress and opens the learning profile", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.classProgress).mockResolvedValue({ classroomId: 10, students: [{
      studentId: 42, username: "be_an", fullName: "Bé An", masteredSkills: 2, developingSkills: 1,
      assessedSkills: 3, assignedWork: 2, completedWork: 1, assessmentAccuracyPercent: 72,
      practiceAttempts: 4, practiceCorrect: 3, practiceAccuracyPercent: 75, practiceHintUses: 2, practiceAiSupportUses: 1,
    }] });
    vi.mocked(teacherApi.studentLearning).mockResolvedValue({ studentId: 42, skills: [{
      skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10 (NUM-01)", masteryLevel: "MASTERED",
      practiceAttempts: 4, practiceCorrect: 3, practiceHintUses: 2, completedAssessments: 1,
      latestAssessmentCorrect: 4, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-18T10:00:00Z",
      evidenceStatus: "NONE", suggestedAction: "NONE", explanation: "", practiceAiSupportUses: 1,
    }] });

    renderCampusStudentsPage();

    expect(await screen.findByText("1/2 bài đã làm")).toBeInTheDocument();
    expect(screen.getByText("2 kỹ năng thành thạo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mở hồ sơ học tập của Bé An" }));
    expect(await screen.findByRole("dialog", { name: "Hồ sơ học tập · Bé An" })).toBeInTheDocument();
    expect(await screen.findByText("Gợi ý AI đã dùng: 1")).toHaveAttribute("title", "Tính theo mức gợi ý trong mỗi lượt làm");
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

  it("previews only the selected material and rejects unsafe media URLs", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.content).mockResolvedValue([{
      id: 77, kind: "MATERIAL", code: "MAT-77", title: "Bài học có hình",
      gradeId: 1, subjectName: "Toán", topicName: "Các số từ 0 đến 10",
      lessonCode: "L-NUM-COUNT", lessonTitle: "Đếm số từ 0 đến 10",
      skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10",
    }]);
    vi.mocked(teacherApi.materialPreview).mockResolvedValue({
      id: 77, code: "MAT-77", title: "Bài học có hình", materialType: "IMAGE",
      description: null,
      components: [{ componentType: "IMAGE", orderIndex: 1, text: null,
        storageUrl: "javascript:alert(1)", altText: "Vật đếm", transcript: null }],
    });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Chương trình & Học liệu/ }));
    expect(teacherApi.materialPreview).not.toHaveBeenCalled();
    fireEvent.click((await screen.findAllByRole("button", { name: /Xem nội dung/ }))[0]);
    fireEvent.click(screen.getByText("Xem trước học liệu"));
    await waitFor(() => expect(teacherApi.materialPreview).toHaveBeenCalledWith(10, 77));
    expect(await screen.findByText("Không thể tải hình ảnh học liệu.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Vật đếm" })).not.toBeInTheDocument();
  });

  it("renders TTS material audio through the safe audio player", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.content).mockResolvedValue([{
      id: 78, kind: "MATERIAL", code: "MAT-78", title: "Hướng dẫn đọc số",
      gradeId: 1, subjectName: "Toán", topicName: "Các số từ 0 đến 10",
      lessonCode: "L-NUM-COUNT", lessonTitle: "Đếm số từ 0 đến 10",
      skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10",
    }]);
    vi.mocked(teacherApi.materialPreview).mockResolvedValue({
      id: 78, code: "MAT-78", title: "Hướng dẫn đọc số", materialType: "AUDIO",
      description: null,
      components: [{ componentType: "TTS", orderIndex: 1, text: "Đọc số một",
        storageUrl: "/media/tts-one.mp3", altText: null, transcript: "Đọc số một" }],
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Chương trình & Học liệu/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: /Xem nội dung/ }))[0]);
    fireEvent.click(screen.getByText("Xem trước học liệu"));

    const audio = await screen.findByLabelText("Âm thanh học liệu");
    expect(audio.tagName).toBe("AUDIO");
    expect(audio).toHaveAttribute("controls");
    expect(audio).toHaveAttribute("src", "/media/tts-one.mp3");
    expect(screen.getByText("Bản chép lời: Đọc số một")).toBeInTheDocument();
  });

  it("renders text, image, video, audio, TTS, and interactive material previews", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.content).mockResolvedValue([{
      id: 79, kind: "MATERIAL", code: "MAT-79", title: "Bài học đa phương tiện",
      gradeId: 1, subjectName: "Toán", topicName: "Các số từ 0 đến 10",
      lessonCode: "L-NUM-COUNT", lessonTitle: "Đếm số từ 0 đến 10",
      skillCode: "NUM-01", skillName: "Đếm đối tượng trong phạm vi 10",
    }]);
    vi.mocked(teacherApi.materialPreview).mockResolvedValue({
      id: 79, code: "MAT-79", title: "Bài học đa phương tiện", materialType: "MULTIMEDIA",
      description: "Fixture đã đọc từ PostgreSQL trong test tích hợp.",
      components: [
        { componentType: "TEXT", orderIndex: 1, text: "Đếm lần lượt các đối tượng.", storageUrl: null,
          altText: null, transcript: null },
        { componentType: "IMAGE", orderIndex: 2, text: null, storageUrl: "/images/learning-bg.webp",
          altText: "Minh họa bài học", transcript: null },
        { componentType: "VIDEO", orderIndex: 3, text: null,
          storageUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
          altText: null, transcript: null },
        { componentType: "AUDIO", orderIndex: 4, text: null,
          storageUrl: "/__audit-uc11__/tts.wav", altText: null, transcript: "Phần đọc thành lời." },
        { componentType: "TTS", orderIndex: 5, text: "Nghe đọc mẫu.",
          storageUrl: "/__audit-uc11__/tts.wav", altText: null, transcript: "Nghe đọc mẫu." },
        { componentType: "INTERACTIVE", orderIndex: 6, text: null,
          storageUrl: "https://apps.mathlearningcenter.org/number-line/", altText: null, transcript: null },
      ],
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Chương trình & Học liệu/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: /Xem nội dung/ }))[0]);
    fireEvent.click(screen.getByText("Xem trước học liệu"));

    expect(await screen.findByText("Đếm lần lượt các đối tượng.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Minh họa bài học" })).toHaveAttribute(
      "src", "/images/learning-bg.webp");
    const video = screen.getByLabelText("Video học liệu");
    expect(video).toHaveAttribute("controls");
    expect(video).toHaveAttribute(
      "src", "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4");
    expect(document.querySelectorAll("audio")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Mở nội dung tương tác" })).toHaveAttribute(
      "href", "https://apps.mathlearningcenter.org/number-line/");
    expect(screen.getByRole("link", { name: "Mở nội dung tương tác" })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("edits an existing practice assignment through the existing composer", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.assignments).mockResolvedValue([assignedPractice()]);
    vi.mocked(teacherApi.assignmentStatus).mockResolvedValue([
      { studentId: 42, fullName: "Bé An", status: "ASSIGNED", completedAt: null, attemptCount: 0, correctCount: 0 },
    ]);
    vi.mocked(teacherApi.updatePracticeAssignment)
      .mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nBé An — bài #2: cùng kỹ năng", 409))
      .mockResolvedValueOnce({ ...assignedPractice(), title: "Bài NUM-01 đã sửa" });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Bài đã giao/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Sửa bài" }))[0]);
    expect(await screen.findByRole("heading", { name: "Chỉnh sửa bài luyện tập cho Lớp 1A" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Tiêu đề bài giao"), { target: { value: "Bài NUM-01 đã sửa" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));

    const body = {
      classroomId: 10, title: "Bài NUM-01 đã sửa", description: "Làm cẩn thận",
      contentIds: [101], studentIds: [42], availableFrom: undefined, dueAt: undefined,
    };
    await waitFor(() => expect(teacherApi.updatePracticeAssignment).toHaveBeenCalledWith(91, body, false));
    const warning = await screen.findByRole("alertdialog", { name: "Có bài giao tương tự" });
    expect(teacherApi.updatePracticeAssignment).toHaveBeenCalledTimes(1);
    fireEvent.click(within(warning).getByRole("button", { name: "Vẫn giao bài" }));
    await waitFor(() => expect(teacherApi.updatePracticeAssignment).toHaveBeenCalledWith(91, body, true));
    expect(await screen.findByText("Đã giao bài thành công.")).toBeInTheDocument();
  });

  it("soft-closes an existing practice assignment after confirmation", async () => {
    mockBaseClassData();
    vi.mocked(teacherApi.assignments).mockResolvedValue([assignedPractice()]);
    vi.mocked(teacherApi.assignmentStatus).mockResolvedValue([]);
    vi.mocked(teacherApi.closeAssignment).mockResolvedValue({
      ...assignedPractice(), status: "CLOSED",
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /Bài đã giao/ }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Ngừng giao" }))[0]);
    const dialog = await screen.findByRole("alertdialog", { name: "Ngừng giao bài?" });
    expect(teacherApi.closeAssignment).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Ngừng giao" }));

    await waitFor(() => expect(teacherApi.closeAssignment).toHaveBeenCalledWith(91));
    expect(await screen.findByText("Đã ngừng giao bài. Lịch sử làm bài được giữ nguyên.")).toBeInTheDocument();
  });
});
