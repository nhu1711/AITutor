import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, DateRangeFilter, MasteryBadge, StatCard, validateDateRange } from ".";

afterEach(cleanup);

describe("Teacher/Parent shared components", () => {
  it("shows missing data as 'Chưa có' instead of 0", () => {
    render(<StatCard label="Độ chính xác" value={null} suffix="%" />);
    expect(screen.getByText("Chưa có")).toBeInTheDocument();
    expect(screen.queryByText("%")).not.toBeInTheDocument();
  });

  it("labels Mastery in Vietnamese and marks it as current", () => {
    render(<MasteryBadge level="NEARLY_MASTERED" current />);
    expect(screen.getByText("Gần thành thạo")).toBeInTheDocument();
    expect(screen.getByText("(mức hiện tại)")).toBeInTheDocument();
  });

  it("validates date ranges", () => {
    expect(validateDateRange("2026-12-10", "2026-12-01")).toMatch(/trước/);
    expect(validateDateRange("2025-01-01", "2026-12-31")).toMatch(/365/);
    expect(validateDateRange("2026-12-01", "2026-12-01")).toBeNull();
    expect(validateDateRange("", "2026-12-01")).toBeNull();
    const onChange = vi.fn();
    render(<DateRangeFilter from="2026-12-10" to="2026-12-01" onChange={onChange} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày bắt đầu");
    fireEvent.click(screen.getByRole("button", { name: "Xóa lọc" }));
    expect(onChange).toHaveBeenCalledWith({ from: "", to: "" });
  });

  it("confirms or cancels without window.confirm", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog open title="Từ chối đề xuất?" confirmLabel="Từ chối" tone="danger"
      onConfirm={onConfirm} onCancel={onCancel}>Không tạo bài giao.</ConfirmDialog>);
    expect(screen.getByRole("alertdialog", { name: "Từ chối đề xuất?" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Từ chối" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
