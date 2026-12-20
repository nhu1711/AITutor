import { expect, it } from "vitest";
import { errorMessage, parentGradeName, parentTitle } from "./parentFormat";

it("explains a non-parent session in Vietnamese instead of the raw server message", () => {
  expect(errorMessage(new Error("Parent account unavailable"))).toMatch(/không phải tài khoản phụ huynh/);
  expect(errorMessage(new Error("Mã liên kết không hợp lệ hoặc đã hết hạn."))).toBe("Mã liên kết không hợp lệ hoặc đã hết hạn.");
});

it("hides technical skill codes from parent titles without changing the source data", () => {
  expect(parentTitle("Đọc số từ 0 đến 10 (NUM-02)")).toBe("Đọc số từ 0 đến 10");
  expect(parentTitle("NUM05: Cùng đếm quả táo")).toBe("Cùng đếm quả táo");
  expect(parentTitle("OPS-05 — Cộng trừ trong phạm vi 10")).toBe("Cộng trừ trong phạm vi 10");
  expect(parentTitle("Cùng đếm quả táo")).toBe("Cùng đếm quả táo");
  expect(parentTitle("[DEMO-KHA-TP26] Luyện đọc số sắp tới hạn")).toBe("Luyện đọc số");
});

it("describes a missing grade without claiming the child is outside every class", () => {
  expect(parentGradeName("Chưa gán khối")).toBe("Chưa cập nhật khối lớp");
  expect(parentGradeName("Lớp 1")).toBe("Lớp 1");
});
