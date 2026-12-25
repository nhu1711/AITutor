import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { teacherApi } from "../api/teacherApi";
import { TeacherQuestionPreview } from "./TeacherQuestionPreview";

/** What the child answered, next to the right answer, loaded when the teacher opens a question. */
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

/** One attempt of one question in a dialog: a title, a short note, a few chips and the answer itself. */
export function AttemptDialog({ title, note, tone = "bad", chips, classId, studentId, attemptId, onClose }: {
  title: string; note: string; tone?: "bad" | "ok"; chips: ReactNode; classId: number; studentId: number; attemptId: number; onClose: () => void;
}) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return <div className="tv4-overlay" onClick={onClose}>
    <div className="tv4-dialog" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
      <header><div><h2>{title}</h2><p className={tone === "ok" ? "is-ok" : undefined}>{note}</p></div>
        <button type="button" className="tv4-dialog-close" aria-label="Đóng" onClick={onClose}><X aria-hidden="true" size={20} /></button></header>
      <div className="tv4-attempt-tags">{chips}</div>
      <AnswerReview classId={classId} studentId={studentId} attemptId={attemptId} title={title} />
    </div>
  </div>;
}
