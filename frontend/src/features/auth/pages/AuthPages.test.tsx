import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { RegisterPage } from "./AuthPages";

afterEach(cleanup);

describe("RegisterPage", () => {
  it("renders Student, Teacher, and Parent registration options", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Tạo tài khoản" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Học sinh/ })).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /Giáo viên/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Phụ huynh/ })).toBeInTheDocument();
  });

  it("shows password requirements when the password field receives focus", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    fireEvent.focus(screen.getByLabelText("Mật khẩu"));

    expect(
      screen.getByText(
        "Mật khẩu tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và chữ số.",
      ),
    ).toBeInTheDocument();
  });
});
