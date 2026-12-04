import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminUserApi } from "../api/adminUserApi";
import { AdminUsersPage } from "./AdminUsersPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminUserApi", () => ({
  adminUserApi: {
    list: vi.fn(),
    updateStatus: vi.fn(),
    updateRole: vi.fn(),
    reviewTeacher: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminUsersPage (UC-23)", () => {
  it("lists accounts, approves a pending teacher, and protects the signed-in admin row", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    vi.mocked(adminUserApi.list).mockResolvedValue([
      {
        id: 1,
        username: "admin_root",
        email: "admin@catemy.local",
        fullName: "Quản trị hệ thống",
        role: "ADMIN",
        status: "ACTIVE",
        gradeId: null,
        gradeName: null,
        emailVerified: true,
        teacherApprovalStatus: "NOT_APPLICABLE",
        teacherReviewedAt: null,
        teacherReviewedBy: null,
        createdAt: "2026-12-01T08:00:00Z",
      },
      {
        id: 12,
        username: "co_mai",
        email: "mai@school.edu.vn",
        fullName: "Cô Mai",
        role: "TEACHER",
        status: "ACTIVE",
        gradeId: null,
        gradeName: null,
        emailVerified: true,
        teacherApprovalStatus: "PENDING",
        teacherReviewedAt: null,
        teacherReviewedBy: null,
        createdAt: "2026-12-04T09:00:00Z",
      },
    ]);
    vi.mocked(adminUserApi.reviewTeacher).mockResolvedValue({
      id: 12,
      username: "co_mai",
      email: "mai@school.edu.vn",
      fullName: "Cô Mai",
      role: "TEACHER",
      status: "ACTIVE",
      gradeId: null,
      gradeName: null,
      emailVerified: true,
      teacherApprovalStatus: "APPROVED",
      teacherReviewedAt: "2026-12-04T10:00:00Z",
      teacherReviewedBy: "admin_root",
      createdAt: "2026-12-04T09:00:00Z",
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/users"]}>
          <AdminUsersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Cô Mai")).toBeInTheDocument();
    expect(screen.getByLabelText("Vai trò của admin_root")).toBeDisabled();
    expect(screen.getByLabelText("Trạng thái của admin_root")).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Phê duyệt" }));
    await waitFor(() =>
      expect(adminUserApi.reviewTeacher).toHaveBeenCalledWith(12, { decision: "APPROVED" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã phê duyệt tài khoản giáo viên @co_mai.",
    );
  });
});
