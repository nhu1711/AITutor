import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminAiTutorConfigApi } from "../api/adminAiTutorConfigApi";
import { AdminAiTutorConfigPage } from "./AdminAiTutorConfigPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminAiTutorConfigApi", () => ({
  adminAiTutorConfigApi: {
    current: vi.fn(),
    history: vi.fn(),
    metrics: vi.fn(),
    update: vi.fn(),
    restoreDefaults: vi.fn(),
    emergencyDisable: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminAiTutorConfigPage (UC-28)", () => {
  it("loads current config, mandatory guardrails, saves a new version, and supports emergency disable", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    const baseVersion = {
      id: 10,
      versionNumber: 1,
      enabled: false,
      disableMode: "NORMAL_DISABLE" as const,
      emergencyDisabled: false,
      allowedGradeIds: [1],
      allowedTopicIds: [],
      allowedSkillCodes: ["NUM-01"],
      maxSupportLevel: 3,
      allowedStrategies: ["GUIDING_QUESTION", "FOCUSED_HINT"],
      maxTurnsPerAttempt: 6,
      maxStudentMessageChars: 300,
      timeoutMs: 8000,
      allowApprovedHintFallback: true,
      changeSummary: "Khởi tạo mặc định",
      updatedById: 1,
      updatedByEmail: "admin@catemy.local",
      createdAt: "2026-04-12T08:00:00Z",
      active: true,
    };
    vi.mocked(adminAiTutorConfigApi.current).mockResolvedValue({
      activeConfig: baseVersion,
      emergencyDisabled: false,
      grades: [{ id: 1, gradeNumber: 1, name: "Lớp 1" }],
      topics: [{ id: 10, gradeId: 1, code: "TOP-01", name: "Các số 0-10" }],
      skills: [
        {
          id: 101,
          gradeId: 1,
          code: "NUM-01",
          name: "Đếm đối tượng trong phạm vi 10",
          reviewStatus: "APPROVED",
        },
      ],
      supportedStrategies: ["GUIDING_QUESTION", "FOCUSED_HINT"],
      mandatoryGuardrails: [
        {
          code: "PRACTICE_ONLY",
          title: "Chỉ hỗ trợ Luyện tập (BR-06)",
          description: "Vô hiệu hóa trong Assessment.",
        },
      ],
    });
    vi.mocked(adminAiTutorConfigApi.history).mockResolvedValue([baseVersion]);
    vi.mocked(adminAiTutorConfigApi.metrics).mockResolvedValue({
      totalSessions: 4,
      totalResponses: 10,
      aiGeneratedCount: 8,
      fallbackCount: 1,
      safetyBlockedCount: 1,
      outOfScopeCount: 0,
      unavailableCount: 0,
      avgLatencyMs: 1450,
      topSkills: [
        {
          skillCode: "NUM-01",
          skillName: "Đếm đối tượng trong phạm vi 10",
          sessionCount: 4,
          interactionCount: 10,
        },
      ],
    });
    vi.mocked(adminAiTutorConfigApi.update).mockResolvedValue({
      ...baseVersion,
      id: 11,
      versionNumber: 2,
      enabled: true,
      disableMode: "NONE",
    });
    vi.mocked(adminAiTutorConfigApi.emergencyDisable).mockResolvedValue({
      ...baseVersion,
      id: 12,
      versionNumber: 2,
      enabled: false,
      disableMode: "EMERGENCY_DISABLE",
      emergencyDisabled: true,
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/ai-tutor-config"]}>
          <AdminAiTutorConfigPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Cấu hình & Chính sách AI Tutor")).toBeInTheDocument();
    expect(screen.getByText("Chỉ hỗ trợ Luyện tập (BR-06)")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Bật AI Tutor cho yêu cầu Luyện tập mới"));
    fireEvent.click(screen.getByRole("button", { name: /Lưu thành phiên bản mới/i }));

    await waitFor(() =>
      expect(adminAiTutorConfigApi.update).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedVersion: 1,
          enabled: true,
          allowedSkillCodes: ["NUM-01"],
        }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Tắt khẩn cấp AI Tutor" }));
    await waitFor(() =>
      expect(adminAiTutorConfigApi.emergencyDisable).toHaveBeenCalledWith(
        expect.objectContaining({ expectedVersion: 1 }),
      ),
    );
  });
});
