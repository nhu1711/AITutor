import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { StudentAvatarMenu } from "./StudentAvatarMenu";

afterEach(cleanup);
it("opens the student menu and closes it on Escape and outside click", () => {
  const logout=vi.fn().mockResolvedValue(undefined);
  render(<MemoryRouter><StudentAvatarMenu logout={logout} /><button type="button">Bên ngoài</button></MemoryRouter>);
  const avatar=screen.getByRole("button",{ name:"Hồ sơ của em" });
  fireEvent.click(avatar);
  expect(avatar).toHaveAttribute("aria-expanded","true");
  expect(screen.getByRole("link",{ name:"Kết quả bài làm" })).toHaveAttribute("href","/student/profile/results");
  expect(screen.getByRole("link",{ name:"Tiến độ học tập" })).toHaveAttribute("href","/student/profile/progress");
  fireEvent.keyDown(document,{ key:"Escape" });
  expect(avatar).toHaveFocus(); expect(avatar).toHaveAttribute("aria-expanded","false");
  fireEvent.click(avatar); fireEvent.pointerDown(screen.getByRole("button",{ name:"Bên ngoài" }));
  expect(screen.queryByRole("link",{ name:"Thông tin cá nhân" })).not.toBeInTheDocument();
  fireEvent.click(avatar); fireEvent.click(screen.getByRole("button",{ name:"Đăng xuất" }));
  expect(logout).toHaveBeenCalledTimes(1);
});
