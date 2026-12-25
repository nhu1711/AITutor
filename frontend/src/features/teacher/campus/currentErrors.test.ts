import { describe, expect, it } from "vitest";
import type { TeacherCurrentError } from "../../../types/teacher";
import { groupByLesson, groupByStudent, groupLessonsByTopic, studentsNeedingSupport } from "./currentErrors";

let attempt = 1;
const wrong = (studentId: number, fullName: string, lessonId: number, exerciseId: number, over: Partial<TeacherCurrentError> = {}): TeacherCurrentError => ({
  studentId, fullName, lessonId, lessonCode: `L${lessonId}`, lessonTitle: `Bài ${lessonId}`, skillCode: `NUM-0${lessonId}`, skillName: `Kỹ năng ${lessonId}`,
  exerciseId, exerciseCode: `EX-${exerciseId}`, exerciseTitle: `Câu ${exerciseId}`, attemptId: attempt++, context: "PRACTICE", attemptNumber: 1,
  observedAt: "2026-12-19T08:05:00Z", ...over,
});

describe("current errors", () => {
  const errors = [
    wrong(1, "An", 1, 10), wrong(1, "An", 1, 11), wrong(1, "An", 2, 20),
    wrong(2, "Bình", 1, 10), wrong(3, "Cúc", 2, 20),
  ];

  it("counts a student once however many questions they have wrong", () => {
    expect(studentsNeedingSupport(errors)).toEqual(new Set([1, 2, 3]));
    expect(studentsNeedingSupport([])).toEqual(new Set());
  });

  it("groups wrong questions by lesson, the lesson with most students first, with each student's own questions", () => {
    const lessons = groupByLesson(errors);
    expect(lessons.map((lesson) => [lesson.lessonId, lesson.students.length, lesson.wrongCount])).toEqual([[1, 2, 3], [2, 2, 2]]);
    const first = lessons[0];
    expect(first.students.map((student) => [student.name, student.questions.length])).toEqual([["An", 2], ["Bình", 1]]);
    expect(first.skillCodes).toEqual(new Set(["NUM-01"]));
    // The question most students got wrong comes first.
    expect(first.questions[0]).toMatchObject({ exerciseId: 10, title: "Câu 10" });
    expect(first.questions[0].studentIds).toEqual(new Set([1, 2]));
  });

  it("groups wrong questions by student, the student with most wrong questions first, with the lesson they struggle with most", () => {
    const students = groupByStudent(errors);
    expect(students.map((student) => [student.name, student.wrongCount])).toEqual([["An", 3], ["Bình", 1], ["Cúc", 1]]);
    expect(students[0].lessons).toEqual([{ lessonId: 1, title: "Bài 1", count: 2 }, { lessonId: 2, title: "Bài 2", count: 1 }]);
  });

  it("returns nothing when no question is wrong", () => {
    expect(groupByLesson([])).toEqual([]);
    expect(groupByStudent([])).toEqual([]);
  });
  it("puts lessons under their topic in curriculum order and keeps lessons without a known topic apart", () => {
    const lessons = groupByLesson([...errors, wrong(4, "Dũng", 3, 30)]);
    const curriculum = [{ id: 2, topicName: "Chủ đề B" }, { id: 1, topicName: "Chủ đề A" }, { id: 9, topicName: "Chủ đề B" }];
    const topics = groupLessonsByTopic(lessons, curriculum);
    expect(topics.map((topic) => [topic.topic, topic.lessons.map((lesson) => lesson.lessonId)])).toEqual([["Chủ đề B", [2]], ["Chủ đề A", [1]], ["", [3]]]);
    expect(groupLessonsByTopic(lessons, []).map((topic) => topic.topic)).toEqual([""]);
  });
});
