import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../api/client";
import { confirmSimilarAssignment, SimilarAssignmentConfirmationRequired } from "./confirmSimilarAssignment";

describe("BR-19 assignment confirmation", () => {
  it("submits once when no similar activity exists", async () => {
    const submit = vi.fn().mockResolvedValue(42);
    expect(await confirmSimilarAssignment(submit)).toBe(42);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(false);
  });

  it("exposes the backend warning and retries only when the page confirms", async () => {
    const submit = vi.fn()
      .mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nStudent A — bài #1: trùng kỹ năng", 409))
      .mockResolvedValueOnce(43);
    const required = await confirmSimilarAssignment(submit).catch((error: unknown) => error);
    expect(required).toBeInstanceOf(SimilarAssignmentConfirmationRequired);
    if (!(required instanceof SimilarAssignmentConfirmationRequired)) throw new Error("Expected confirmation request");
    expect(required.message).toContain("Có bài giao tương tự:");
    expect(submit).toHaveBeenCalledOnce();
    expect(await required.retry()).toBe(43);
    expect(submit.mock.calls).toEqual([[false], [true]]);
  });

  it("does not create an assignment when Teacher closes the warning", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nStudent A — bài #1", 409));
    const required = await confirmSimilarAssignment(submit).catch((error: unknown) => error);
    expect(required).toBeInstanceOf(SimilarAssignmentConfirmationRequired);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(false);
  });

  it("does not require confirmation on validation or access errors", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Không có quyền", 403));
    await expect(confirmSimilarAssignment(submit)).rejects.toThrow("Không có quyền");
  });

  it("does not treat unrelated 409 conflicts as a similar-assignment warning", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Đề xuất đã được xử lý.", 409));
    await expect(confirmSimilarAssignment(submit)).rejects.toThrow("Đề xuất đã được xử lý.");
    expect(submit).toHaveBeenCalledOnce();
  });
});
