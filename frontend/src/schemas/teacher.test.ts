import { describe, expect, it } from "vitest";
import { teacherClassProgressSchema } from "./teacher";

describe("teacher API schemas", () => {
  it("accepts the class progress response contract", () => {
    expect(teacherClassProgressSchema.parse({ classroomId: 4, students: [] })).toEqual({
      classroomId: 4,
      students: [],
    });
  });

  it("rejects malformed progress instead of trusting a TypeScript cast", () => {
    expect(() => teacherClassProgressSchema.parse({ classroomId: "4", students: [] })).toThrow();
  });
});
