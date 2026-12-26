import type { AssessmentQuestion } from "./api";

/** The questions of a finished test with what the student answered and whether each answer was right (never the answer key). */
export function AssessmentQuestionList({ questions, answerLabel }: {
  questions?: AssessmentQuestion[]; answerLabel: string;
}) {
  if (!questions || questions.length === 0) {
    return <p className="profile-muted">Chi tiết đáp án chưa được công bố.</p>;
  }
  return (
    <section className="profile-attempt-timeline" aria-label="Các câu trong bài kiểm tra">
      <h4>Từng câu trong bài ({questions.length} câu)</h4>
      <ol className="profile-attempt-list">
        {questions.map((question, index) => {
          const tone = question.correct === true ? "is-correct" : question.correct === false ? "is-review" : "";
          return (
            <li key={`${index}-${question.title}`} className={`profile-attempt-row ${tone}`}>
              <div className="profile-item-top">
                <strong>Câu {index + 1}: {question.title}</strong>
                <span className={`profile-result-chip ${tone}`}>
                  {question.correct === true ? "Đúng" : question.correct === false ? "Chưa đúng" : "Chưa có kết quả"}
                </span>
              </div>
              <span className="profile-attempt-answer">{answerLabel}: {question.answerText}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
