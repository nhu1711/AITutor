import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { StudentAvatarMenu } from "./StudentAvatarMenu";
import { StudentLayout, TeacherLayout } from "./Layouts";

const setRole = vi.fn();
const apiLogout = vi.fn().mockResolvedValue(undefined);
vi.mock("../../app/auth", () => ({
  useAuth: () => ({ setRole, role: "STUDENT", profile: { id: 7, username: "student" } }),
}));
vi.mock("../../features/auth/api/authApi", () => ({
  authApi: { logout: () => apiLogout() },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  setRole.mockReset();
  apiLogout.mockClear();
});

it("opens the student menu, supports keyboard navigation, and closes on Escape and outside click", () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <StudentAvatarMenu logout={logout} />
      <button type="button">Bên ngoài</button>
    </MemoryRouter>,
  );
  const avatar = screen.getByRole("button", { name: "Hồ sơ của em" });
  expect(avatar).toHaveAttribute("aria-haspopup", "menu");
  fireEvent.click(avatar);
  expect(avatar).toHaveAttribute("aria-expanded", "true");

  const infoLink = screen.getByRole("link", { name: "Thông tin cá nhân" });
  const resultsLink = screen.getByRole("link", { name: "Kết quả bài làm" });
  const progressLink = screen.getByRole("link", { name: "Tiến độ học tập" });
  const parentLink = screen.getByRole("link", { name: "Liên kết phụ huynh" });
  const logoutButton = screen.getByRole("button", { name: "Đăng xuất" });
  expect(resultsLink).toHaveAttribute("href", "/student/profile/results");
  expect(progressLink).toHaveAttribute("href", "/student/profile/progress");
  expect(parentLink).toHaveAttribute("href", "/student/parent-link");

  infoLink.focus();
  fireEvent.keyDown(infoLink, { key: "ArrowDown" });
  expect(resultsLink).toHaveFocus();
  fireEvent.keyDown(resultsLink, { key: "End" });
  expect(logoutButton).toHaveFocus();
  fireEvent.keyDown(logoutButton, { key: "Home" });
  expect(infoLink).toHaveFocus();
  fireEvent.keyDown(infoLink, { key: "ArrowUp" });
  expect(logoutButton).toHaveFocus();

  fireEvent.keyDown(document, { key: "Escape" });
  expect(avatar).toHaveFocus();
  expect(avatar).toHaveAttribute("aria-expanded", "false");

  fireEvent.click(avatar);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Bên ngoài" }));
  expect(screen.queryByRole("link", { name: "Thông tin cá nhân" })).not.toBeInTheDocument();

  fireEvent.click(avatar);
  fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  expect(logout).toHaveBeenCalledTimes(1);
});

it("places the circular avatar immediately before the existing logout button and shares logout flow", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const queryClient = new QueryClient();
  queryClient.setQueryData(["student-profile", 7, "account"], { username: "student" });
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <StudentLayout>
          <div>Nội dung</div>
        </StudentLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  const actions = container.querySelector(".student-headbar-actions");
  expect(actions).not.toBeNull();
  const children = Array.from(actions?.children ?? []);
  expect(children[0]).toHaveClass("student-avatar-menu");
  expect(children[1]).toHaveClass("headbar-logout");

  // Header logout clears profile cache and auth role
  fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  await waitFor(() => expect(setRole).toHaveBeenCalledWith(null));
  expect(apiLogout).toHaveBeenCalledTimes(1);
  expect(queryClient.getQueryData(["student-profile", 7, "account"])).toBeUndefined();
});

it("triggers the same shared logout flow from the avatar dropdown", async () => {
  vi.stubEnv("VITE_API_MODE", "real");
  const queryClient = new QueryClient();
  queryClient.setQueryData(["student-profile", 7, "account"], { username: "student" });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <StudentLayout>
          <div>Nội dung</div>
        </StudentLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Hồ sơ của em" }));
  const logoutButtons = screen.getAllByRole("button", { name: "Đăng xuất" });
  expect(logoutButtons).toHaveLength(2);
  fireEvent.click(logoutButtons[0]);
  await waitFor(() => expect(setRole).toHaveBeenCalledWith(null));
  expect(apiLogout).toHaveBeenCalledTimes(1);
  expect(queryClient.getQueryData(["student-profile", 7, "account"])).toBeUndefined();
});

it("does not render the student avatar menu in TeacherLayout", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TeacherLayout>
          <div>Giáo viên</div>
        </TeacherLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.queryByRole("button", { name: "Hồ sơ của em" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Đăng xuất" })).toBeInTheDocument();
});
