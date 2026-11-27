import { describe, expect, it } from "vitest";
import { withinTwentyAssessments, withinTwentyLessons, withinTwentyPractice, vietnameseNumberWords } from "./withinTwentyData";

describe("NUM-05 to NUM-08 content", () => {
  it("maps the four skills to the 11–20 topic with eight practice exercises each", () => {
    expect(withinTwentyLessons.map((lesson) => lesson.skills[0]?.skill.code)).toEqual(["NUM-05", "NUM-06", "NUM-07", "NUM-08"]);
    for (const code of ["05", "07", "08"]) expect(withinTwentyPractice.filter((exercise) => exercise.skillId === `skill-num-${code}`)).toHaveLength(8);
    const reading = withinTwentyPractice.filter((exercise) => exercise.skillId === "skill-num-06");
    expect(reading).toHaveLength(10);
    expect(reading.every((exercise, index) => index === 0 || Math.abs(exercise.displayedNumber! - reading[index - 1].displayedNumber!) > 1)).toBe(true);
  });
  it("uses verified Vietnamese 11–20 words and independent five-question assessments", () => {
    expect(vietnameseNumberWords[15]).toBe("mười lăm");
    expect(vietnameseNumberWords[20]).toBe("hai mươi");
    expect(withinTwentyAssessments.every((assessment) => assessment.exercises.length >= 5)).toBe(true);
  });
  it("includes required interaction formats", () => {
    const formats = (skill: string) => withinTwentyPractice.filter((item) => item.skillId === skill).map((item) => item.type);
    expect(formats("skill-num-05")).toEqual(expect.arrayContaining(["DRAG_DROP", "MULTIPLE_CHOICE"]));
    expect(formats("skill-num-06").every((type) => type === "SPEAK_NUMBER")).toBe(true);
    expect(formats("skill-num-07")).toEqual(expect.arrayContaining(["MATCHING", "WRITE_NUMBER"]));
    expect(formats("skill-num-08")).toEqual(expect.arrayContaining(["DRAG_DROP", "SORTING"]));
  });
});
