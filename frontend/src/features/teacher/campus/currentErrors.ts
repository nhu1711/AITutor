import type { TeacherCurrentError } from "../../../types/teacher";

/**
 * A student's mistakes are the questions whose latest valid attempt (practice or assessment) is wrong.
 * Answering the question correctly later clears it, so nothing here is a "pattern" or an error category.
 * Support, Overview and Reports all read from this one list, so their numbers always agree.
 */

export type StudentInLesson = { id: number; name: string; questions: TeacherCurrentError[] };
export type LessonQuestion = { exerciseId: number; title: string; studentIds: Set<number> };
export type LessonErrors = {
  lessonId: number; title: string; skillCodes: Set<string>; wrongCount: number;
  students: StudentInLesson[]; questions: LessonQuestion[];
};
export type StudentErrors = {
  id: number; name: string; wrongCount: number; questions: TeacherCurrentError[];
  lessons: { lessonId: number; title: string; count: number }[];
};

/** Students who currently have at least one wrong question. */
export const studentsNeedingSupport = (errors: TeacherCurrentError[]) => new Set(errors.map((item) => item.studentId));

/** One card per lesson with wrong questions; the lesson most students struggle with first. */
export function groupByLesson(errors: TeacherCurrentError[]): LessonErrors[] {
  const lessons = new Map<number, LessonErrors>();
  for (const item of errors) {
    const card = lessons.get(item.lessonId) ?? { lessonId: item.lessonId, title: item.lessonTitle, skillCodes: new Set<string>(), wrongCount: 0, students: [], questions: [] };
    card.skillCodes.add(item.skillCode);
    card.wrongCount += 1;
    const student = card.students.find((entry) => entry.id === item.studentId);
    if (student) student.questions.push(item);
    else card.students.push({ id: item.studentId, name: item.fullName, questions: [item] });
    const question = card.questions.find((entry) => entry.exerciseId === item.exerciseId);
    if (question) question.studentIds.add(item.studentId);
    else card.questions.push({ exerciseId: item.exerciseId, title: item.exerciseTitle, studentIds: new Set([item.studentId]) });
    lessons.set(item.lessonId, card);
  }
  for (const card of lessons.values()) {
    card.students.sort((a, b) => b.questions.length - a.questions.length || a.name.localeCompare(b.name, "vi"));
    card.questions.sort((a, b) => b.studentIds.size - a.studentIds.size || a.title.localeCompare(b.title, "vi"));
  }
  return [...lessons.values()].sort((a, b) => b.students.length - a.students.length || b.wrongCount - a.wrongCount || a.title.localeCompare(b.title, "vi"));
}

/** One card per student with wrong questions; the student with the most wrong questions first. */
export function groupByStudent(errors: TeacherCurrentError[]): StudentErrors[] {
  const students = new Map<number, StudentErrors>();
  for (const item of errors) {
    const card = students.get(item.studentId) ?? { id: item.studentId, name: item.fullName, wrongCount: 0, questions: [], lessons: [] };
    card.wrongCount += 1;
    card.questions.push(item);
    const lesson = card.lessons.find((entry) => entry.lessonId === item.lessonId);
    if (lesson) lesson.count += 1;
    else card.lessons.push({ lessonId: item.lessonId, title: item.lessonTitle, count: 1 });
    students.set(item.studentId, card);
  }
  for (const card of students.values()) card.lessons.sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "vi"));
  return [...students.values()].sort((a, b) => b.wrongCount - a.wrongCount || a.name.localeCompare(b.name, "vi"));
}
