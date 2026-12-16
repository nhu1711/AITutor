import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminAuthApi } from "../api/adminAuthApi";
import { adminCurriculumApi } from "../api/adminCurriculumApi";
import { AdminCurriculumPage } from "./AdminCurriculumPage";

vi.mock("../api/adminAuthApi", () => ({
  adminAuthApi: {
    me: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("../api/adminCurriculumApi", () => ({
  adminCurriculumApi: {
    overview: vi.fn(),
    createSubject: vi.fn(),
    updateSubject: vi.fn(),
    createTopic: vi.fn(),
    updateTopic: vi.fn(),
    createOutcome: vi.fn(),
    updateOutcome: vi.fn(),
    createSkill: vi.fn(),
    updateSkill: vi.fn(),
    createLesson: vi.fn(),
    updateLesson: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminCurriculumPage (UC-24)", () => {
  it("renders navigable hierarchy tree, creates a topic, and switches to lessons tab", async () => {
    vi.mocked(adminAuthApi.me).mockResolvedValue({
      id: 1,
      email: "admin@catemy.local",
      role: "ADMIN",
    });
    vi.mocked(adminCurriculumApi.overview).mockResolvedValue({
      grades: [{ id: 1, gradeNumber: 1, name: "Lớp 1" }],
      subjects: [
        { id: 1, code: "MATH", name: "Toán", description: null, status: "ACTIVE", gradeIds: [1] },
      ],
      topics: [
        {
          id: 10,
          gradeId: 1,
          gradeName: "Lớp 1",
          subjectId: 1,
          subjectCode: "MATH",
          subjectName: "Toán",
          code: "G1_NUM_10",
          name: "Các số từ 0 đến 10",
          description: "Đếm và so sánh",
          orderIndex: 1,
          status: "PUBLISHED",
        },
      ],
      outcomes: [
        {
          id: 20,
          gradeId: 1,
          subjectId: 1,
          code: "MOET_G1_01",
          description: "Đếm, đọc, viết các số trong phạm vi 10",
          sourceDocument: "GDPT 2018",
          sourcePage: "12",
        },
      ],
      skills: [
        {
          id: 101,
          gradeId: 1,
          subjectId: 1,
          code: "NUM-01",
          name: "Đếm đối tượng trong phạm vi 10",
          description: null,
          observableIndicator: "Đếm đúng không bỏ sót",
          evidenceExample: null,
          reviewStatus: "APPROVED",
          outcomeIds: [20],
          prerequisiteSkillIds: [],
        },
      ],
      lessons: [
        {
          id: 201,
          topicId: 10,
          topicCode: "G1_NUM_10",
          topicName: "Các số từ 0 đến 10",
          code: "L1_01",
          title: "Bài 1: Đếm đến 10",
          description: null,
          orderIndex: 1,
          status: "PUBLISHED",
          version: 1,
          skills: [
            {
              skillId: 101,
              skillCode: "NUM-01",
              skillName: "Đếm đối tượng trong phạm vi 10",
              role: "PRIMARY",
            },
          ],
        },
      ],
    });
    vi.mocked(adminCurriculumApi.createTopic).mockResolvedValue({
      id: 11,
      gradeId: 1,
      gradeName: "Lớp 1",
      subjectId: 1,
      subjectCode: "MATH",
      subjectName: "Toán",
      code: "G1_SHAPES",
      name: "Hình khối cơ bản",
      description: null,
      orderIndex: 2,
      status: "DRAFT",
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/admin/curriculum"]}>
          <AdminCurriculumPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText("Cây phân cấp: Môn học → Khối lớp → Chủ đề → Bài học → Kỹ năng"),
    ).toBeInTheDocument();
    expect(screen.getByText(/G1_NUM_10/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Chủ đề" }));
    expect(await screen.findByText("Các số từ 0 đến 10")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "+ Thêm chủ đề" }));
    fireEvent.change(screen.getByLabelText("Mã chủ đề"), { target: { value: "g1_shapes" } });
    fireEvent.change(screen.getByLabelText("Tên chủ đề"), { target: { value: "Hình khối cơ bản" } });
    fireEvent.change(screen.getByLabelText("Thứ tự hiển thị"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Thêm chủ đề" }));

    await waitFor(() =>
      expect(adminCurriculumApi.createTopic).toHaveBeenCalledWith({
        gradeId: 1,
        subjectId: 1,
        code: "G1_SHAPES",
        name: "Hình khối cơ bản",
        description: undefined,
        orderIndex: 2,
        status: "DRAFT",
      }),
    );

    fireEvent.click(screen.getByRole("tab", { name: "Bài học" }));
    expect(await screen.findByText("Bài 1: Đếm đến 10")).toBeInTheDocument();
  });
});
