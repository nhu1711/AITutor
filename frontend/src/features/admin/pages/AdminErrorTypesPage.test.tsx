import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminErrorApi } from "../api/adminErrorApi";
import { AdminErrorTypesPage } from "./AdminErrorTypesPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminErrorApi", () => ({
  adminErrorApi: {
    list: vi.fn(),
    skills: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    replaceSkills: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminErrorTypesPage (UC-27)", () => {
  it("lists error types in streamlined mode (no create/delete) and updates skill mappings", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    vi.mocked(adminErrorApi.skills).mockResolvedValue([
      {
        id: 101,
        code: "NUM-01",
        name: "Đếm đối tượng trong phạm vi 10",
        topicName: "Các số từ 0 đến 10",
        reviewStatus: "APPROVED",
      },
      {
        id: 105,
        code: "NUM-05",
        name: "Đếm đối tượng trong phạm vi 20",
        topicName: "Các số từ 11 đến 20",
        reviewStatus: "APPROVED",
      },
    ]);
    vi.mocked(adminErrorApi.list).mockResolvedValue([
      {
        id: 1,
        code: "OBJECT_SELECTION_INCOMPLETE",
        name: "Chưa chọn đủ đồ vật",
        description: "Số đồ vật được chạm ít hơn số đồ vật trong câu hỏi.",
        evidenceCount: 4,
        skills: [
          {
            id: 101,
            code: "NUM-01",
            name: "Đếm đối tượng trong phạm vi 10",
            topicName: "Các số từ 0 đến 10",
          },
        ],
      },
    ]);
    vi.mocked(adminErrorApi.replaceSkills).mockResolvedValue({
      id: 1,
      code: "OBJECT_SELECTION_INCOMPLETE",
      name: "Chưa chọn đủ đồ vật",
      description: "Số đồ vật được chạm ít hơn số đồ vật trong câu hỏi.",
      evidenceCount: 4,
      skills: [
        {
          id: 101,
          code: "NUM-01",
          name: "Đếm đối tượng trong phạm vi 10",
          topicName: "Các số từ 0 đến 10",
        },
        {
          id: 105,
          code: "NUM-05",
          name: "Đếm đối tượng trong phạm vi 20",
          topicName: "Các số từ 11 đến 20",
        },
      ],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/errors"]}>
          <AdminErrorTypesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Chưa chọn đủ đồ vật")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Xóa" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thêm loại lỗi" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Ánh xạ kỹ năng \(1\)/ }));
    const checkboxes = screen.getAllByLabelText(/NUM-05 · Đếm đối tượng trong phạm vi 20/);
    fireEvent.click(checkboxes[checkboxes.length - 1]);
    fireEvent.click(screen.getByRole("button", { name: /Lưu ánh xạ \(2 kỹ năng\)/ }));

    await waitFor(() =>
      expect(adminErrorApi.replaceSkills).toHaveBeenCalledWith(1, { skillIds: [101, 105] }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Đã lưu ánh xạ kỹ năng cho OBJECT_SELECTION_INCOMPLETE.",
    );
  });
});
