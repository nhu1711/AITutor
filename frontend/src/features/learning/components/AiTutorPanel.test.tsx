import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aiTutorApi } from "../api/aiTutorApi";
import { AiTutorPanel } from "./AiTutorPanel";

vi.mock("../api/aiTutorApi", () => ({
  aiTutorApi: {
    getState: vi.fn(),
    interact: vi.fn(),
    endSession: vi.fn(),
  },
}));

vi.mock("../recognition/vietnameseTts", () => ({
  speakVietnamese: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AiTutorPanel (UC-07)", () => {
  it("opens panel, requests a hint, and supports student follow-up reply", async () => {
    vi.mocked(aiTutorApi.getState).mockResolvedValue({
      available: true,
      enabled: true,
      emergencyDisabled: false,
      unavailableReason: null,
      skillCode: "NUM-01",
      maxSupportLevel: 3,
      currentSupportLevel: 0,
      maxTurns: 6,
      usedTurns: 0,
      sessionStatus: "NOT_STARTED",
      quickReplies: ["Gợi ý cho em", "Em chưa hiểu đề"],
      messages: [],
    });
    vi.mocked(aiTutorApi.interact)
      .mockResolvedValueOnce({
        outcome: "AI_HINT_GENERATED",
        responseType: "GUIDING_QUESTION",
        supportLevel: 1,
        message: "Em thử chỉ tay vào từng quả táo rồi đếm từ 1 nhé!",
        requiresStudentResponse: true,
        quickReplies: ["Em đếm lại nhé", "Gợi ý thêm cho em"],
        usedTurns: 1,
        maxTurns: 6,
        sessionStatus: "ACTIVE",
        interaction: {
          id: 11,
          turnNumber: 1,
          role: "AI_TUTOR",
          requestType: "HINT_REQUEST",
          responseType: "GUIDING_QUESTION",
          supportLevel: 1,
          message: "Em thử chỉ tay vào từng quả táo rồi đếm từ 1 nhé!",
          outcome: "AI_HINT_GENERATED",
          createdAt: "2026-04-12T08:00:00Z",
        },
      })
      .mockResolvedValueOnce({
        outcome: "APPROVED_HINT_FALLBACK",
        responseType: "FOCUSED_HINT",
        supportLevel: 2,
        message: "Mỗi quả táo chỉ đếm một lần thôi nha.",
        requiresStudentResponse: false,
        quickReplies: ["Em làm bài tiếp nhé"],
        usedTurns: 2,
        maxTurns: 6,
        sessionStatus: "ACTIVE",
        interaction: {
          id: 12,
          turnNumber: 2,
          role: "AI_TUTOR",
          requestType: "STUDENT_REPLY",
          responseType: "FOCUSED_HINT",
          supportLevel: 2,
          message: "Mỗi quả táo chỉ đếm một lần thôi nha.",
          outcome: "APPROVED_HINT_FALLBACK",
          createdAt: "2026-04-12T08:01:00Z",
        },
      });

    render(<AiTutorPanel runId="attempt-50" />);

    fireEvent.click(screen.getByRole("button", { name: /Hỏi AI Tutor/i }));
    await waitFor(() => expect(aiTutorApi.getState).toHaveBeenCalledWith("attempt-50"));

    fireEvent.click(screen.getByRole("button", { name: "Gợi ý cho em" }));
    expect(
      await screen.findByText("Em thử chỉ tay vào từng quả táo rồi đếm từ 1 nhé!"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Nhập câu hỏi cho AI Tutor"), {
      target: { value: "Em đếm bị nhầm rồi" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi câu hỏi" }));

    expect(
      await screen.findByText("Mỗi quả táo chỉ đếm một lần thôi nha."),
    ).toBeInTheDocument();
    expect(screen.getByText("Gợi ý đã duyệt")).toBeInTheDocument();
  });

  it("shows friendly disabled notice without blocking practice", async () => {
    vi.mocked(aiTutorApi.getState).mockResolvedValue({
      available: false,
      enabled: false,
      emergencyDisabled: false,
      unavailableReason:
        "AI Tutor hiện đang tạm ngưng. Em vẫn có thể tiếp tục làm bài luyện tập.",
      skillCode: "NUM-01",
      maxSupportLevel: 3,
      currentSupportLevel: 0,
      maxTurns: 6,
      usedTurns: 0,
      sessionStatus: "NOT_STARTED",
      quickReplies: [],
      messages: [],
    });

    render(<AiTutorPanel runId="attempt-50" />);
    fireEvent.click(screen.getByRole("button", { name: /Hỏi AI Tutor/i }));
    expect(
      await screen.findByText(
        "AI Tutor hiện đang tạm ngưng. Em vẫn có thể tiếp tục làm bài luyện tập.",
      ),
    ).toBeInTheDocument();
  });
});
