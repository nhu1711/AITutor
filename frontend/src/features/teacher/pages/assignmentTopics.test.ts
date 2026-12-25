import { describe, expect, it } from "vitest";
import type { TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";
import { groupAssignmentsByTopic, OTHER_TOPIC } from "./assignmentTopics";

const lesson = (id: number, code: string, topicName: string): TeacherCurriculumLesson => ({ id, code, title: `Bài ${code}`, subjectName: "Toán", topicName });
const content = (id: number, kind: TeacherContent["kind"], lessonCode: string, topicName: string): TeacherContent =>
  ({ id, kind, code: `C${id}`, title: `Nội dung ${id}`, gradeId: 1, topicName, lessonCode });
const assignment = (id: number, kind: "PRACTICE" | "ASSESSMENT", contentIds: number[], extra: Partial<{ review: boolean; status: string }> = {}) =>
  ({ id, kind, contentIds, review: false, status: "PUBLISHED", ...extra });

const curriculum = [lesson(1, "L1", "Số đến 10"), lesson(2, "L2", "Số đến 10"), lesson(3, "L3", "Phép cộng")];
const items = [
  content(10, "EXERCISE", "L1", "Số đến 10"), content(11, "ASSESSMENT", "L1", "Số đến 10"),
  content(12, "EXERCISE", "L2", "Số đến 10"), content(13, "EXERCISE", "L3", "Phép cộng"),
];

describe("groupAssignmentsByTopic", () => {
  const all = [assignment(1, "PRACTICE", [10]), assignment(2, "ASSESSMENT", [11]), assignment(3, "PRACTICE", [12], { review: true }), assignment(4, "PRACTICE", [13], { status: "CLOSED" })];

  it("lists each assignment under its topic and tells which lessons got practice and a test", () => {
    const topics = groupAssignmentsByTopic(all, all, items, curriculum, true);
    expect(topics.map((topic) => [topic.topic, topic.items.map((item) => item.id)])).toEqual([["Số đến 10", [1, 2, 3]], ["Phép cộng", [4]]]);
    expect(topics[0].lessons).toEqual([
      { code: "L1", title: "Bài L1", practice: true, assessment: true },
      { code: "L2", title: "Bài L2", practice: true, assessment: false }, // a review counts as practice
    ]);
    // A stopped assignment does not count as given.
    expect(topics[1].lessons).toEqual([{ code: "L3", title: "Bài L3", practice: false, assessment: false }]);
  });

  it("keeps coverage of the whole class while a filter narrows the list, and hides empty topics then", () => {
    const onlyTests = all.filter((item) => item.kind === "ASSESSMENT");
    const topics = groupAssignmentsByTopic(onlyTests, all, items, curriculum, false);
    expect(topics.map((topic) => topic.topic)).toEqual(["Số đến 10"]);
    expect(topics[0].lessons[0]).toMatchObject({ practice: true, assessment: true });
  });

  it("shows topics nothing was assigned in, and puts assignments of unknown lessons last", () => {
    const stray = assignment(9, "PRACTICE", [999]);
    const topics = groupAssignmentsByTopic([stray], [stray], items, curriculum, true);
    expect(topics.map((topic) => [topic.topic, topic.items.length])).toEqual([["Số đến 10", 0], ["Phép cộng", 0], [OTHER_TOPIC, 1]]);
  });
});
