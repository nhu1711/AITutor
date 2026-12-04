import { BookOpenCheck, Check, ClipboardCheck, Flag } from "lucide-react";
import type { ReactNode } from "react";

type SessionMode = "PRACTICE" | "ASSESSMENT";

export function ExerciseSessionFrame({
  mode,
  title = "Bài học",
  current,
  total,
  children,
  navigation,
  flaggedQuestionIndexes,
  completedQuestionIndexes,
  savedQuestionIndexes,
  onGoToQuestion,
  onToggleCurrentFlag,
}: {
  mode: SessionMode;
  title?: string;
  current: number;
  total: number;
  children: ReactNode;
  navigation: ReactNode;
  flaggedQuestionIndexes: Set<number>;
  completedQuestionIndexes?: Set<number>;
  savedQuestionIndexes?: Set<number>;
  onGoToQuestion: (index: number) => void;
  onToggleCurrentFlag: () => void;
}) {
  const practice = mode === "PRACTICE";
  const Icon = practice ? BookOpenCheck : ClipboardCheck;
  const label = practice ? "Luyện tập" : "Kiểm tra";
  const description = practice
    ? "Làm từng câu theo nhịp của em. Em có thể xin gợi ý khi cần."
    : "Tự làm từng câu. Câu trả lời sẽ được lưu trước khi chuyển tiếp.";
  const percent = Math.round((current / total) * 100);

  return (
    <div className="exercise-session-frame">
      <header className="exercise-session-summary">
        <div className="exercise-session-summary__intro">
          <span className="exercise-session-summary__eyebrow">{label}</span>
          <div>
            <Icon aria-hidden="true" size={24} />
            <strong>{title}</strong>
          </div>
          <p>{description}</p>
        </div>
        <div className="exercise-session-summary__progress">
          <span>
            Câu {current}/{total}
          </span>
          <div
            className="exercise-session-progress-bar"
            aria-label={`Vị trí câu hỏi ${percent}%`}
          >
            <i style={{ width: `${percent}%` }} />
          </div>
        </div>
      </header>
      <div className="exercise-session-grid">
        <main>{children}</main>
        <aside
          className="exercise-session-sidebar"
          aria-label="Tiến độ bài làm"
        >
          <Icon aria-hidden="true" size={28} />
          <strong>
            Câu {current} trên {total}
          </strong>
          <span>
            {practice ? "Cứ từ từ và làm thật kỹ." : "Hãy tự tin chọn đáp án."}
          </span>
          {practice && completedQuestionIndexes ? (
            <span className="exercise-session-completed-count">Đã làm {completedQuestionIndexes.size}/{total} câu</span>
          ) : null}
          {!practice && savedQuestionIndexes ? (
            <span className="exercise-session-completed-count">Đã lưu {savedQuestionIndexes.size}/{total} câu</span>
          ) : null}
          <div
            className="exercise-session-question-list"
            aria-label="Chuyển đến câu hỏi"
          >
            {Array.from({ length: total }, (_, index) => {
              const active = index === current - 1;
              const flagged = flaggedQuestionIndexes.has(index);
              const completed = practice
                ? Boolean(completedQuestionIndexes?.has(index))
                : Boolean(savedQuestionIndexes?.has(index));
              const doneLabel = practice ? ", đã làm" : ", đã lưu";
              return (
                <button
                  className={`exercise-session-question ${active ? "is-current" : ""} ${flagged ? "is-flagged" : ""} ${completed ? "is-completed" : ""}`}
                  type="button"
                  key={index}
                  onClick={() => onGoToQuestion(index)}
                  aria-current={active ? "step" : undefined}
                  aria-label={`Câu ${index + 1}${completed ? doneLabel : ""}${flagged ? ", đã đánh dấu" : ""}`}
                >
                  {index + 1}
                  {completed ? <Check className="exercise-session-completed-icon" aria-hidden="true" size={12} /> : null}
                  {flagged ? <Flag aria-hidden="true" size={11} /> : null}
                </button>
              );
            })}
          </div>
          <button
            className="exercise-session-flag-button"
            type="button"
            onClick={onToggleCurrentFlag}
            aria-pressed={flaggedQuestionIndexes.has(current - 1)}
          >
            <Flag aria-hidden="true" size={17} />
            {flaggedQuestionIndexes.has(current - 1)
              ? "Bỏ cờ câu này"
              : "Đặt cờ câu này"}
          </button>
          <div className="exercise-session-sidebar__nav">{navigation}</div>
        </aside>
      </div>
    </div>
  );
}
