import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import { StudentParentLinkPage } from "./ParentPages";

vi.mock("../api/parentApi", () => ({ parentApi: {
  children: vi.fn(), issueCode: vi.fn(), link: vi.fn(), unlink: vi.fn(),
  progress: vi.fn(), report: vi.fn(), assignments: vi.fn(), assignmentDetail: vi.fn(), skillHistory: vi.fn(),
} }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function renderPage(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>);
}

describe("Parent pages", () => {
  it("lets a student request a one-time parent link code", async () => {
    vi.mocked(parentApi.issueCode).mockResolvedValue({ code: "sample-one-time-code", expiresAt: "2026-12-03T12:00:00Z" });
    renderPage(<StudentParentLinkPage />);
    fireEvent.click(screen.getByRole("button", { name: "Tạo mã liên kết" }));
    expect(await screen.findByText("sample-one-time-code")).toBeInTheDocument();
    expect(parentApi.issueCode).toHaveBeenCalledOnce();
  });
});
