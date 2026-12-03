import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { TeacherAnalyticsPage } from "./TeacherAnalyticsPage";

vi.mock("../api/teacherApi", () => ({ teacherApi: {
  classes: vi.fn(), classProgress: vi.fn(), evidenceGroups: vi.fn(), recommendations: vi.fn(),
  refreshRecommendations: vi.fn(), reviewRecommendation: vi.fn(), studentLearning: vi.fn(), skillHistory: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("TeacherAnalyticsPage", () => {
  it("handles a teacher with no classes without requesting class data", async () => {
    vi.mocked(teacherApi.classes).mockResolvedValue([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><TeacherAnalyticsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Tiến độ và cá nhân hóa" })).toBeInTheDocument());
    expect(teacherApi.classProgress).not.toHaveBeenCalled();
    expect(screen.getByText("Chưa có lớp")).toBeInTheDocument();
  });
});
