import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AccountMenu } from "./AccountMenu";

afterEach(cleanup);

it("opens the cat-avatar menu, lists the account links and logs out", () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  render(<MemoryRouter><AccountMenu label="Tài khoản giáo viên" logout={logout}
    items={[{ to: "/teacher/account", label: "Thông tin cá nhân", icon: null }]} /></MemoryRouter>);
  const trigger = screen.getByRole("button", { name: "Tài khoản giáo viên" });
  expect(screen.queryByRole("link", { name: "Thông tin cá nhân" })).not.toBeInTheDocument();
  fireEvent.click(trigger);
  expect(screen.getByRole("link", { name: "Thông tin cá nhân" })).toHaveAttribute("href", "/teacher/account");
  fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  expect(logout).toHaveBeenCalledOnce();
  expect(screen.queryByRole("link", { name: "Thông tin cá nhân" })).not.toBeInTheDocument();
});
