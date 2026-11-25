import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AdminLoginPage } from "./AdminPages";

describe("AdminLoginPage", () => {
  it("keeps the Admin entry point separate from public login", () => {
    render(
      <MemoryRouter>
        <AdminLoginPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Đăng nhập quản trị" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Về đăng nhập người dùng" }),
    ).toHaveAttribute("href", "/login");
  });
});
