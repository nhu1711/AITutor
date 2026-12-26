import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { TeacherQuestionPreview } from "../teacher/pages/TeacherQuestionPreview";
import type { AssessmentQuestion } from "./api";

function QuestionRow({ question, index, answerLabel, answeredLabel }: {
  question: AssessmentQuestion; index: number; answerLabel: string; answeredLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const tone = question.correct === true ? "is-correct" : question.correct === false ? "is-review" : "";
  const canOpen = question.question !== undefined && question.question !== null;
  const head = (
    <>
      <span className="profile-item-top">
        <strong>Câu {index + 1}: {question.title}</strong>
        <span className={`profile-result-chip ${tone}`}>
          {question.correct === true ? "Đúng" : question.correct === false ? "Chưa đúng" : "Chưa có kết quả"}
        </span>
      </span>
      <span className="profile-attempt-answer">{answerLabel}: {question.answerText}</span>
    </>
  );
  return (
    <li className={`profile-attempt-row ${tone}`}>
      {canOpen ? (
        <button type="button" className="profile-question-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {head}
          <span className="profile-question-hint"><ChevronDown aria-hidden="true" size={15} /> {open ? "Ẩn hình câu hỏi" : "Xem hình câu hỏi"}</span>
        </button>
      ) : head}
      {canOpen && open ? (
        <div className="tc-preview-scope">
          <TeacherQuestionPreview
            title={question.title}
            question={question.question}
            answer={question.answer ?? undefined}
            correct={question.correct ?? undefined}
            answeredLabel={answeredLabel}
          />
        </div>
      ) : null}
    </li>
  );
}

/** One "see the picture" toggle: draws the question as the child saw it with the answer they gave (never the answer key). */
export function QuestionPicture({ title, question, answer, correct, answeredLabel }: {
  title: string; question?: unknown; answer?: unknown; correct?: boolean | null; answeredLabel: string;
}) {
  const [open, setOpen] = useState(false);
  if (question === undefined || question === null) return null;
  return (
    <div className="profile-question-picture">
      <button type="button" className="profile-question-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="profile-question-hint"><ChevronDown aria-hidden="true" size={15} /> {open ? "Ẩn hình câu hỏi" : "Xem hình câu hỏi"}</span>
      </button>
      {open ? (
        <div className="tc-preview-scope">
          <TeacherQuestionPreview title={title} question={question} answer={answer ?? undefined}
            correct={correct ?? undefined} answeredLabel={answeredLabel} />
        </div>
      ) : null}
    </div>
  );
}

/** The questions of a finished test; each one opens to the picture of the question and what was chosen (never the answer key). */
export function AssessmentQuestionList({ questions, answerLabel, answeredLabel }: {
  questions?: AssessmentQuestion[]; answerLabel: string; answeredLabel: string;
}) {
  if (!questions || questions.length === 0) {
    return <p className="profile-muted">Chi tiết đáp án chưa được công bố.</p>;
  }
  return (
    <section className="profile-attempt-timeline" aria-label="Các câu trong bài kiểm tra">
      <h4>Từng câu trong bài ({questions.length} câu)</h4>
      <ol className="profile-attempt-list">
        {questions.map((question, index) => (
          <QuestionRow key={`${index}-${question.title}`} question={question} index={index}
            answerLabel={answerLabel} answeredLabel={answeredLabel} />
        ))}
      </ol>
    </section>
  );
}
