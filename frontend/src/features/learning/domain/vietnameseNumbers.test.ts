import { describe, expect, it } from "vitest";
import { parseVietnameseNumber } from "./vietnameseNumbers";

describe("Vietnamese number recognition", () => {
  it("accepts defined spoken numbers and digits from zero through ten", () => {
    const words = [
      "không",
      "một",
      "hai",
      "ba",
      "bốn",
      "năm",
      "sáu",
      "bảy",
      "tám",
      "chín",
      "mười",
    ];
    words.forEach((word, number) => {
      expect(parseVietnameseNumber(` ${word.toUpperCase()}! `)).toBe(number);
      expect(parseVietnameseNumber(String(number))).toBe(number);
    });
  });

  it("rejects ambiguous sentences and out-of-range numbers", () => {
    for (const transcript of [
      "",
      "một hai",
      "số tám",
      "tám hoặc chín",
      "21",
      "01",
    ]) {
      expect(parseVietnameseNumber(transcript)).toBeNull();
    }
  });

  it("recognizes spoken and numeric forms from eleven to twenty", () => {
    ["mười một", "mười hai", "mười ba", "mười bốn", "mười lăm", "mười sáu", "mười bảy", "mười tám", "mười chín", "hai mươi"].forEach((word, index) => {
      expect(parseVietnameseNumber(word)).toBe(index + 11);
      expect(parseVietnameseNumber(String(index + 11))).toBe(index + 11);
    });
  });
});
