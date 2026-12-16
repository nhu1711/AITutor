import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminMaterialApi } from "../api/adminMaterialApi";
import { AdminMaterialsPage } from "./AdminMaterialsPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminMaterialApi", () => ({
  adminMaterialApi: {
    list: vi.fn(),
    references: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminMaterialsPage (UC-25)", () => {
  it("lists materials, renders visual preview with image fallback, approves, and creates with lesson order", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    vi.mocked(adminMaterialApi.references).mockResolvedValue({
      lessons: [{ id: 201, code: "L1_01", title: "Bài 1: Đếm đến 10", topicName: "Các số 0-10" }],
      skills: [{ id: 101, code: "NUM-01", name: "Đếm đối tượng trong phạm vi 10" }],
    });
    vi.mocked(adminMaterialApi.list).mockResolvedValue([
      {
        id: 1,
        code: "MAT_COUNT_01",
        title: "Học đếm đồ vật",
        materialType: "MULTIMEDIA",
        description: "Học liệu nháp",
        origin: "EDITORIAL",
        status: "DRAFT",
        version: 1,
        createdAt: "2026-04-12T08:00:00Z",
        referencedCount: 0,
        components: [
          {
            id: 11,
            componentType: "TEXT",
            orderIndex: 1,
            text: "Hãy đếm lần lượt từng quả táo.",
            mediaResourceId: null,
            storageUrl: null,
            mimeType: null,
            altText: null,
            transcript: null,
            durationSeconds: null,
            rightsNote: null,
          },
          {
            id: 12,
            componentType: "IMAGE",
            orderIndex: 2,
            text: null,
            mediaResourceId: 50,
            storageUrl: "/images/missing-apple.png",
            mimeType: "image/png",
            altText: "Hình quả táo",
            transcript: null,
            durationSeconds: null,
            rightsNote: null,
          },
        ],
        lessons: [
          {
            id: 201,
            code: "L1_01",
            title: "Bài 1: Đếm đến 10",
            topicName: "Các số 0-10",
            orderIndex: 1,
          },
        ],
        skills: [{ id: 101, code: "NUM-01", name: "Đếm đối tượng trong phạm vi 10" }],
      },
    ]);
    vi.mocked(adminMaterialApi.updateStatus).mockResolvedValue({
      id: 1,
      code: "MAT_COUNT_01",
      title: "Học đếm đồ vật",
      materialType: "MULTIMEDIA",
      description: "Học liệu nháp",
      origin: "EDITORIAL",
      status: "APPROVED",
      version: 1,
      createdAt: "2026-04-12T08:00:00Z",
      referencedCount: 0,
      components: [],
      lessons: [],
      skills: [],
    });
    vi.mocked(adminMaterialApi.create).mockResolvedValue({
      id: 2,
      code: "MAT_NEW_01",
      title: "Bài đọc mới",
      materialType: "TEXT",
      description: null,
      origin: "EDITORIAL",
      status: "DRAFT",
      version: 1,
      createdAt: null,
      referencedCount: 0,
      components: [],
      lessons: [],
      skills: [],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/materials"]}>
          <AdminMaterialsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Học đếm đồ vật")).toBeInTheDocument();
    expect(screen.getByText(/Các số 0-10 →/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Xem trước" }));
    const previewImg = await screen.findByAltText("Hình quả táo");
    fireEvent.error(previewImg);
    expect(await screen.findByText(/Không thể tải hình ảnh/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Phê duyệt" }));
    await waitFor(() => expect(adminMaterialApi.updateStatus).toHaveBeenCalledWith(1, "APPROVED"));

    fireEvent.click(screen.getByRole("button", { name: "+ Tạo học liệu" }));
    fireEvent.change(screen.getByLabelText("Mã học liệu"), { target: { value: "mat_new_01" } });
    fireEvent.change(screen.getByLabelText("Tiêu đề học liệu"), { target: { value: "Bài đọc mới" } });
    fireEvent.change(screen.getByLabelText("Nội dung văn bản hiển thị"), {
      target: { value: "Quan sát hình và đếm số lượng." },
    });
    fireEvent.click(screen.getByLabelText(/L1_01 · Bài 1: Đếm đến 10/));
    fireEvent.change(screen.getByLabelText("Thứ tự trong bài L1_01"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo học liệu" }));

    await waitFor(() =>
      expect(adminMaterialApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "MAT_NEW_01",
          title: "Bài đọc mới",
          materialType: "TEXT",
          status: "DRAFT",
          lessonOrders: [{ lessonId: 201, orderIndex: 3 }],
          components: [
            expect.objectContaining({
              componentType: "TEXT",
              text: "Quan sát hình và đếm số lượng.",
            }),
          ],
        }),
      ),
    );
  });
});
