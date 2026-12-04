import { describe, expect, it } from "vitest";
import { parentChildSchema, parentProgressSchema } from "./parent";

describe("parent API schemas", () => {
  it("accepts the linked child and progress contracts", () => {
    expect(parentChildSchema.parse({
      studentId: 7,
      fullName: "Học sinh thử nghiệm",
      gradeName: "Lớp 1",
      linkedAt: "2026-12-03T10:00:00Z",
    }).studentId).toBe(7);
    expect(parentProgressSchema.parse({
      studentId: 7,
      fullName: "Học sinh thử nghiệm",
      gradeName: "Lớp 1",
      from: "2026-11-03",
      to: "2026-12-03",
      skills: [],
      activities: [],
      assignments: [],
    }).skills).toEqual([]);
  });

  it("rejects malformed linked child identities", () => {
    expect(() => parentChildSchema.parse({
      studentId: "7",
      fullName: "Học sinh thử nghiệm",
      gradeName: "Lớp 1",
      linkedAt: "2026-12-03T10:00:00Z",
    })).toThrow();
  });
});
