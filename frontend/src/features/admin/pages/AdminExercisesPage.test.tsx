import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminExerciseApi } from "../api/adminExerciseApi";
import { AdminExercisesPage } from "./AdminExercisesPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminExerciseApi", () => ({
  adminExerciseApi: {
    list: vi.fn(),
    references: vi.fn(),
    create: vi.fn(),
    updateDraft: vi.fn(),
    createDraftVersion: vi.fn(),
    validateVersion: vi.fn(),
    cloneToDraft: vi.fn(),
    archive: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminExercisesPage (UC-26)", () => {
  it("shows V11 read-only publication notice, separated preview, validation, cloning, and draft creation", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    vi.mocked(adminExerciseApi.references).mockResolvedValue({
      skills: [{ id: 101, code: "NUM-01", name: "Đếm trong phạm vi 10" }],
      lessons: [{ id: 201, code: "L-NUM-COUNT", title: "Bài 1: Đếm đến 10", topicName: "Số 0-10" }],
      authorableTypes: [
        "MULTIPLE_CHOICE",
        "TAP_TO_COUNT",
        "DRAG_DROP",
        "FILL_BLANK",
        "ORDERING",
        "MATCHING",
        "SORTING",
        "PLACE_VALUE",
      ],
      publisherWorkflowAvailable: false,
      publisherBlockedReason:
        "Chức năng xuất bản phiên bản bài tập đang bị khóa chờ cấu hình publisher DB role theo V11.",
    });
    vi.mocked(adminExerciseApi.list).mockResolvedValue([
      {
        id: 1,
        code: "EX-N01-01",
        title: "Cùng đếm quả táo",
        exerciseType: "MULTIPLE_CHOICE",
        interactionType: "MULTIPLE_CHOICE",
        difficulty: "EASY",
        status: "APPROVED",
        origin: "EDITORIAL",
        instructionAudioText: "Hãy đếm quả táo",
        createdAt: "2026-04-12T08:00:00Z",
        lockedForInPlaceEdit: true,
        lockReason: "Bài tập đã phê duyệt/xuất bản không được sửa tại chỗ.",
        latestVersionNumber: 1,
        hasPublishedVersion: true,
        totalAttempts: 15,
        skills: [{ skillId: 101, skillCode: "NUM-01", skillName: "Đếm trong phạm vi 10", weight: 1 }],
        lessons: [
          {
            lessonId: 201,
            lessonCode: "L-NUM-COUNT",
            lessonTitle: "Bài 1: Đếm đến 10",
            topicName: "Số 0-10",
            orderIndex: 1,
          },
        ],
        versions: [
          {
            id: 10,
            versionNumber: 1,
            questionData: {
              instruction: "Đếm tất cả quả táo rồi chọn đáp án đúng.",
              options: [
                { id: "count-4", label: "4" },
                { id: "count-5", label: "5" },
              ],
            },
            answerKey: { optionId: "count-5" },
            gradingRule: { mode: "EXACT" },
            createdAt: "2026-04-12T08:00:00Z",
            published: true,
            currentPublication: true,
            publishedAt: "2026-04-12T09:00:00Z",
            attemptCount: 15,
            assessmentSetCount: 1,
            hints: [
              {
                id: 100,
                level: 1,
                hintType: "TEXT",
                text: "Chỉ vào từng quả táo khi đếm.",
                source: "EDITORIAL",
                status: "APPROVED",
              },
            ],
          },
        ],
      },
      {
        id: 2,
        code: "EX_DRAFT_02",
        title: "Bài nháp điền số",
        exerciseType: "FILL_BLANK",
        interactionType: "FILL_BLANK",
        difficulty: "EASY",
        status: "DRAFT",
        origin: "EDITORIAL",
        instructionAudioText: null,
        createdAt: "2026-04-12T10:00:00Z",
        lockedForInPlaceEdit: false,
        lockReason: null,
        latestVersionNumber: 1,
        hasPublishedVersion: false,
        totalAttempts: 0,
        skills: [],
        lessons: [],
        versions: [
          {
            id: 20,
            versionNumber: 1,
            questionData: { instruction: "Điền số: 2 + 2 = ?" },
            answerKey: { value: 4 },
            gradingRule: { mode: "EXACT" },
            createdAt: "2026-04-12T10:00:00Z",
            published: false,
            currentPublication: false,
            publishedAt: null,
            attemptCount: 0,
            assessmentSetCount: 0,
            hints: [],
          },
        ],
      },
    ]);
    vi.mocked(adminExerciseApi.validateVersion).mockResolvedValue({
      valid: true,
      errors: [],
    });
    vi.mocked(adminExerciseApi.cloneToDraft).mockResolvedValue({
      id: 3,
      code: "EX-N01-01_COPY",
      title: "Cùng đếm quả táo (Bản sao)",
      exerciseType: "MULTIPLE_CHOICE",
      interactionType: "MULTIPLE_CHOICE",
      difficulty: "EASY",
      status: "DRAFT",
      origin: "EDITORIAL",
      instructionAudioText: null,
      createdAt: null,
      lockedForInPlaceEdit: false,
      lockReason: null,
      latestVersionNumber: 1,
      hasPublishedVersion: false,
      totalAttempts: 0,
      skills: [],
      lessons: [],
      versions: [],
    });
    vi.mocked(adminExerciseApi.archive).mockResolvedValue({
      id: 2,
      code: "EX_DRAFT_02",
      title: "Bài nháp điền số",
      exerciseType: "FILL_BLANK",
      interactionType: "FILL_BLANK",
      difficulty: "EASY",
      status: "ARCHIVED",
      origin: "EDITORIAL",
      instructionAudioText: null,
      createdAt: null,
      lockedForInPlaceEdit: true,
      lockReason: "Bài tập đã lưu trữ ở chế độ chỉ đọc.",
      latestVersionNumber: 1,
      hasPublishedVersion: false,
      totalAttempts: 0,
      skills: [],
      lessons: [],
      versions: [],
    });
    vi.mocked(adminExerciseApi.create).mockResolvedValue({
      id: 4,
      code: "EX_NEW_01",
      title: "Phép cộng mới",
      exerciseType: "MULTIPLE_CHOICE",
      interactionType: "MULTIPLE_CHOICE",
      difficulty: "EASY",
      status: "DRAFT",
      origin: "EDITORIAL",
      instructionAudioText: null,
      createdAt: null,
      lockedForInPlaceEdit: false,
      lockReason: null,
      latestVersionNumber: 1,
      hasPublishedVersion: false,
      totalAttempts: 0,
      skills: [],
      lessons: [],
      versions: [],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/exercises"]}>
          <AdminExercisesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/đang bị khóa chờ cấu hình publisher DB role/i)).toBeInTheDocument();
    expect(screen.getByText("Cùng đếm quả táo")).toBeInTheDocument();
    expect(screen.getByText("Bài tập đã phê duyệt/xuất bản không được sửa tại chỗ.")).toBeInTheDocument();

    // Expand separated preview for APPROVED exercise and validate
    const previewButtons = screen.getAllByRole("button", { name: "Xem trước & Phiên bản" });
    fireEvent.click(previewButtons[0]);
    expect(
      await screen.findByText("Đề bài công khai (questionData — hiển thị cho học sinh)"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Đáp án chấm điểm riêng (answerKey — chỉ Admin MFA thấy)"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Chỉ vào từng quả táo khi đếm/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Kiểm định phiên bản v1" }));
    await waitFor(() => expect(adminExerciseApi.validateVersion).toHaveBeenCalledWith(1, 10));
    expect(await screen.findByText(/Kết quả kiểm định: Hợp lệ/)).toBeInTheDocument();

    // Clone APPROVED exercise to DRAFT
    const cloneButtons = screen.getAllByRole("button", { name: "Nhân bản bản nháp" });
    fireEvent.click(cloneButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận nhân bản" }));
    await waitFor(() =>
      expect(adminExerciseApi.cloneToDraft).toHaveBeenCalledWith(1, {
        newCode: "EX-N01-01_COPY",
        newTitle: "Cùng đếm quả táo (Bản sao)",
      }),
    );

    // Archive DRAFT exercise (soft archive)
    fireEvent.click(screen.getByRole("button", { name: "Lưu trữ" }));
    await waitFor(() => expect(adminExerciseApi.archive).toHaveBeenCalledWith(2));

    // Create a new DRAFT exercise
    fireEvent.change(screen.getByLabelText("Mã bài tập"), { target: { value: "ex_new_01" } });
    fireEvent.change(screen.getByLabelText("Tiêu đề bài tập"), {
      target: { value: "Phép cộng mới" },
    });
    fireEvent.click(screen.getByLabelText(/NUM-01 · Đếm trong phạm vi 10/));
    fireEvent.click(screen.getByRole("button", { name: "Tạo bài tập bản nháp" }));

    await waitFor(() =>
      expect(adminExerciseApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "EX_NEW_01",
          title: "Phép cộng mới",
          interactionType: "MULTIPLE_CHOICE",
          difficulty: "EASY",
          skillIds: [101],
        }),
      ),
    );
  });
});
