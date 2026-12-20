import { expect, it } from "vitest";
import { errorMessage } from "./parentFormat";

it("explains a non-parent session in Vietnamese instead of the raw server message", () => {
  expect(errorMessage(new Error("Parent account unavailable"))).toMatch(/không phải tài khoản phụ huynh/);
  expect(errorMessage(new Error("Mã liên kết không hợp lệ hoặc đã hết hạn."))).toBe("Mã liên kết không hợp lệ hoặc đã hết hạn.");
});
