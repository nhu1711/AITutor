import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authApi } from "../api/authApi";
import { LoginPage } from "./LoginPage";

const setProfile = vi.fn();
vi.mock("../../../app/auth", () => ({ useAuth: () => ({ setProfile }) }));
vi.mock("../api/authApi", () => ({ authApi: { login: vi.fn() }, beginGoogleLogin: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/teacher" element={<p>Trang giáo viên</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LoginPage (Catemy design)", () => {
  it("renders the designed scene with the real login form and links", () => {
    renderLogin();
    expect(screen.getByRole("heading", { name: "Chào bạn! Đăng nhập" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tên đăng nhập hoặc email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByRole("link", { name: "Quên mật khẩu?" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("button", { name: "Lời chúc của mèo Mun" })).toBeInTheDocument();
  });

  it("signs in through the existing auth API and redirects by role", async () => {
    vi.mocked(authApi.login).mockResolvedValue({ role: "TEACHER" } as Awaited<ReturnType<typeof authApi.login>>);
    renderLogin();
    fireEvent.change(screen.getByLabelText("Tên đăng nhập hoặc email"), { target: { value: "co_lan" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "matkhau123" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    expect(await screen.findByText("Trang giáo viên")).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({ identifier: "co_lan", password: "matkhau123" });
    expect(setProfile).toHaveBeenCalled();
  });

  it("shows the API error without leaving the page", async () => {
    vi.mocked(authApi.login).mockRejectedValue(new Error("Sai tên đăng nhập hoặc mật khẩu."));
    renderLogin();
    fireEvent.change(screen.getByLabelText("Tên đăng nhập hoặc email"), { target: { value: "co_lan" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "sai" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Sai tên đăng nhập"));
  });
});
