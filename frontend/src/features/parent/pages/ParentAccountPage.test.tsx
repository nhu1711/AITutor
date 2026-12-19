import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { authApi } from "../../auth/api/authApi";
import { parentApi } from "../api/parentApi";
import { ParentAccountPage } from "./ParentAccountPage";

vi.mock("../api/parentApi", () => ({ parentApi: { children: vi.fn() } }));
vi.mock("../../auth/api/authApi", () => ({ authApi: { me: vi.fn(), logout: vi.fn() } }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><ParentAccountPage /></MemoryRouter></QueryClientProvider>);
}

const profile = { id: 5, username: "parent.fixture", email: "parent@example.test", role: "PARENT" as const,
  status: "ACTIVE", emailVerified: true, teacherApprovalStatus: "" };

describe("ParentAccountPage", () => {
  it("shows the signed-in account and linked children read-only", async () => {
    vi.mocked(authApi.me).mockResolvedValue(profile);
    vi.mocked(parentApi.children).mockResolvedValue([
      { studentId: 11, fullName: "Student fixture", gradeName: "Lớp 1", linkedAt: "2026-12-01T00:00:00Z" },
    ]);
    renderPage();
    expect((await screen.findAllByText("parent.fixture")).length).toBeGreaterThan(0);
    expect(screen.getByText("parent@example.test")).toBeInTheDocument();
    expect(screen.getByText(/Email đã xác minh/)).toBeInTheDocument();
    expect(await screen.findByText("Student fixture")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đổi mật khẩu/ })).toHaveAttribute("href", "/change-password");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("offers linking when no child is linked yet", async () => {
    vi.mocked(authApi.me).mockResolvedValue(profile);
    vi.mocked(parentApi.children).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole("link", { name: "Liên kết ngay" })).toHaveAttribute("href", "/parent");
  });

  it("opens the header account menu with the parent entries", async () => {
    vi.mocked(authApi.me).mockResolvedValue(profile);
    vi.mocked(parentApi.children).mockResolvedValue([]);
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Tài khoản phụ huynh" }));
    const menu = document.getElementById("tp-account-options")!;
    expect(menu).toHaveTextContent("Tài khoản của tôi");
    expect(menu).toHaveTextContent("Tiến độ của con");
    expect(menu).toHaveTextContent("Đăng xuất");
  });
});
