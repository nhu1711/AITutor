import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../../api/client";
import { confirmSimilarAssignment } from "./confirmSimilarAssignment";

afterEach(() => vi.restoreAllMocks());

describe("BR-19 assignment confirmation", () => {
  it("submits once when no similar activity exists", async () => {
    const submit = vi.fn().mockResolvedValue(42);
    expect(await confirmSimilarAssignment(submit)).toBe(42);
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(false);
  });

  it("shows the backend warning and retries only after Teacher confirmation", async () => {
    const dialog = vi.spyOn(window, "confirm").mockReturnValue(true);
    const submit = vi.fn()
      .mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nStudent A — bài #1: trùng kỹ năng", 409))
      .mockResolvedValueOnce(43);
    expect(await confirmSimilarAssignment(submit)).toBe(43);
    expect(dialog).toHaveBeenCalledWith(expect.stringContaining("Có bài giao tương tự:"));
    expect(submit.mock.calls).toEqual([[false], [true]]);
  });

  it("does not create an assignment when Teacher cancels the warning", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Có bài giao tương tự:\nStudent A — bài #1", 409));
    await expect(confirmSimilarAssignment(submit)).rejects.toThrow("Đã hủy giao bài");
    expect(submit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledWith(false);
  });

  it("does not ask for confirmation on validation or access errors", async () => {
    const dialog = vi.spyOn(window, "confirm");
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Không có quyền", 403));
    await expect(confirmSimilarAssignment(submit)).rejects.toThrow("Không có quyền");
    expect(dialog).not.toHaveBeenCalled();
  });

  it("does not treat unrelated 409 conflicts as a similar-assignment warning", async () => {
    const dialog = vi.spyOn(window, "confirm");
    const submit = vi.fn().mockRejectedValueOnce(new ApiError("Đề xuất đã được xử lý.", 409));
    await expect(confirmSimilarAssignment(submit)).rejects.toThrow("Đề xuất đã được xử lý.");
    expect(dialog).not.toHaveBeenCalled();
    expect(submit).toHaveBeenCalledOnce();
  });
});
