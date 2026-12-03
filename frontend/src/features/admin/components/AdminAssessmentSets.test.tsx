import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { adminAssessmentApi } from "../api/adminAssessmentApi";
import { AdminAssessmentSets } from "./AdminAssessmentSets";

vi.mock("../api/adminAssessmentApi", () => ({ adminAssessmentApi: {
  list: vi.fn(), questions: vi.fn(), clone: vi.fn(), reorder: vi.fn(), publish: vi.fn(), select: vi.fn(),
} }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("shows published sets and lets an admin select one", async () => {
  vi.mocked(adminAssessmentApi.list).mockResolvedValue([
    { id: 2, assessment_id: 1, skill_code: "NUM-02", skill_name: "Đọc số", assessment_title: "Kiểm tra", set_code: "B", version_number: 1, status: "PUBLISHED", question_count: 11, selected: false },
  ]);
  vi.mocked(adminAssessmentApi.select).mockResolvedValue(undefined);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminAssessmentSets /></QueryClientProvider>);
  expect(await screen.findByText("Đọc số")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Chọn bộ này" }));
  await waitFor(() => expect(adminAssessmentApi.select).toHaveBeenCalledWith(2));
  expect(await screen.findByRole("status")).toHaveTextContent("Đã lưu thay đổi");
});
