import { expect, it } from "vitest";
import { withinTwentyPractice } from "../features/learning/data/withinTwentyData";
import { tensUnitsPractice } from "../features/learning/data/tensUnitsData";
import { publicExercise, privateMockAnswer } from "./publicExercise";
import { openPracticeExercise, resetLearningStore, submitPracticeRun } from "./learningStore";

it("separates matching cards and removes grading mappings from public payloads", () => {
  const original = withinTwentyPractice.find((exercise) => exercise.type === "MATCHING")!;
  const visible = publicExercise(original);
  expect(visible.matchingPairs).toBeUndefined();
  expect(visible.matchingLeftCards).toHaveLength(original.matchingPairs!.length);
  expect(visible.matchingRightCards).toHaveLength(original.matchingPairs!.length);
  const json = JSON.stringify(visible);
  for (const pair of original.matchingPairs!) {
    expect(json).not.toContain(pair.leftId);
    expect(json).not.toContain(pair.rightId);
  }
  const left = visible.matchingLeftCards![0]!;
  const right = visible.matchingRightCards![0]!;
  expect(privateMockAnswer(original, { type: "MATCHING", pairs: [{ leftId: left.id, rightId: right.id }] })).toMatchObject({ type: "MATCHING", pairs: [expect.objectContaining({ leftId: expect.any(String), rightId: expect.any(String) })] });
  const pairs = original.matchingPairs!.map((pair) => ({
    leftId: visible.matchingLeftCards!.find((card) => card.label === pair.leftLabel)!.id,
    rightId: visible.matchingRightCards!.find((card) => card.label === pair.rightLabel)!.id,
  }));
  const opened = openPracticeExercise("public-payload-test", original.id, "lesson-num-07");
  expect(submitPracticeRun("public-payload-test", opened.run!.id, { type: "MATCHING", pairs }).correct).toBe(true);
  resetLearningStore();
});
it("removes sorting answer assignments from the display object", () => {
  const original = tensUnitsPractice.find((exercise) => exercise.type === "SORTING")!;
  const visible = publicExercise(original);
  expect(visible.sortingCorrectCategoryByObjectId).toBeUndefined();
  expect(visible.sortingCategories).toEqual(original.sortingCategories);
  expect(visible.objects).toEqual(original.objects);
});
