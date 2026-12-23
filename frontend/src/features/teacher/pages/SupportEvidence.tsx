import { useQueries, useQuery } from "@tanstack/react-query";
import type { TeacherEvidenceGroup } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { TeacherQuestionPreview } from "./TeacherQuestionPreview";

export type WrongAnswer = {
  evidenceId: number; attemptId: number; exerciseTitle: string; context: "PRACTICE" | "ASSESSMENT" | string;
  attemptNumber: number; observedAt: string; errorCode: string; errorName: string; skillCode: string;
};

/** Every wrong answer with a recognised error for one student, newest first. */
export function useStudentWrongAnswers(classId: number, studentId: number, pairs: TeacherEvidenceGroup[]) {
  const results = useQueries({ queries: pairs.map((pair) => ({
    queryKey: ["teacher", "evidence-occurrences", classId, pair.skillCode, pair.errorCode, studentId],
    queryFn: () => teacherApi.evidenceOccurrences(classId, pair.skillCode, pair.errorCode, studentId),
  })) });
  const rows: WrongAnswer[] = results.flatMap((query, index) => (query.data ?? []).map((item) => ({
    evidenceId: item.evidenceId, attemptId: item.attemptId, exerciseTitle: item.exerciseTitle, context: item.context,
    attemptNumber: item.attemptNumber, observedAt: item.observedAt, errorCode: pairs[index].errorCode,
    errorName: pairs[index].errorName, skillCode: pairs[index].skillCode,
  }))).sort((a, b) => b.observedAt.localeCompare(a.observedAt));
  return { rows, loading: results.some((query) => query.isLoading), failed: results.some((query) => query.error) };
}

/** What the child answered, next to the right answer, loaded when the teacher opens a wrong answer. */
export function AnswerReview({ classId, studentId, attemptId, title }: { classId: number; studentId: number; attemptId: number; title: string }) {
  const review = useQuery({
    queryKey: ["teacher", "attempt-review", classId, studentId, attemptId],
    queryFn: () => teacherApi.attemptReview(classId, studentId, attemptId),
  });
  if (review.isLoading) return <p role="status">Đang tải câu hỏi…</p>;
  if (review.error || !review.data) return <p role="alert">Không tải được câu hỏi đã làm.</p>;
  const { question, answer, correctAnswer, correct, hints } = review.data;
  return <TeacherQuestionPreview title={title} question={question} answer={answer} correctAnswer={correctAnswer} correct={correct} hints={hints} />;
}
