import { Check, CircleHelp, X } from "lucide-react";
import type { TeacherAttemptReview } from "../../../types/teacher";
import { MathObjectArtwork } from "../../learning/components/MathObjectArtwork";
import "./teacherQuestionPreview.css";

type JsonObject = Record<string, unknown>;

const QUESTION_TYPE_LABELS: Record<string, string> = {
  MULTIPLE_CHOICE: "Chọn đáp án",
  TAP_TO_COUNT: "Chạm và đếm",
  DRAG_DROP: "Kéo thả đồ vật",
  FILL_BLANK: "Điền số",
  ORDERING: "Sắp xếp",
  MATCHING: "Nối cặp",
  SORTING: "Phân loại",
  PLACE_VALUE: "Chục và đơn vị",
  OPS_ACTIVITY: "Phép tính",
  SPEAK_NUMBER: "Đọc số",
  WRITE_NUMBER: "Viết số",
};

const object = (value: unknown): JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonObject : {};
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown, fallback = "") => typeof value === "string" ? value : fallback;
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;
const visibleValue = (value: unknown): string | number =>
  typeof value === "string" || (typeof value === "number" && Number.isFinite(value)) ? value : "?";

function readableHint(value: unknown): string {
  if (typeof value === "string") return value;
  const hint = object(value);
  return text(hint.text) || text(hint.content) || text(hint.message) || "Gợi ý đã được hiển thị trong lượt làm.";
}

function answerLabel(question: JsonObject, answer: unknown): string {
  const value = object(answer);
  const kind = text(value.type, text(question.type));
  const options = array(question.options).map(object);
  const objects = array(question.objects).map(object);
  const objectName = (id: unknown) => {
    const found = objects.find((item) => item.id === id);
    return text(found?.label) || text(found?.symbol) || String(id ?? "");
  };
  const optionName = (id: unknown) => text(options.find((item) => item.id === id)?.label) || String(id ?? "");
  if (kind === "MULTIPLE_CHOICE") return optionName(value.optionId);
  if (kind === "TAP_TO_COUNT") return `${array(value.objectIds).map(objectName).join(", ")}${value.optionId ? ` · chọn ${optionName(value.optionId)}` : ""}`;
  if (kind === "DRAG_DROP") return array(value.itemIds).map(objectName).join(", ") || "Chưa ghi nhận vật được chọn";
  if (kind === "SPEAK_NUMBER") return text(value.transcript, "Không ghi nhận lời đọc");
  if (kind === "WRITE_NUMBER") return text(value.recognizedValue, "Không nhận diện được chữ số");
  if (kind === "FILL_BLANK") return value.value === undefined ? "Chưa điền số" : String(value.value);
  if (kind === "ORDERING") return array(value.numbers).join(" → ") || "Chưa sắp xếp số";
  if (kind === "MATCHING") return array(value.pairs).map((pair) => {
    const item = object(pair);
    const left = array(question.matchingLeftCards).map(object).find((card) => card.id === item.leftId);
    const right = array(question.matchingRightCards).map(object).find((card) => card.id === item.rightId);
    return `${text(left?.label, String(item.leftId ?? ""))} ↔ ${text(right?.label, String(item.rightId ?? ""))}`;
  }).join(" · ") || "Chưa nối cặp";
  if (kind === "SORTING") {
    const categories = array(question.sortingCategories).map(object);
    const selections = object(value.categoryByObjectId);
    return Object.entries(selections).map(([id, categoryId]) => {
      const category = categories.find((item) => item.id === categoryId);
      return `${objectName(id)} → ${text(category?.label, String(categoryId))}`;
    }).join(" · ") || "Chưa phân loại";
  }
  if (kind === "PLACE_VALUE") return `Chục: ${value.tens ?? "—"} · Đơn vị: ${value.units ?? "—"}`;
  if (kind === "OPS_ACTIVITY") return value.value === null || value.value === undefined ? "Chưa nhập kết quả" : String(value.value);
  return "Câu trả lời đã được lưu.";
}

function QuestionVisual({ question, answer }: { question: JsonObject; answer?: unknown }) {
  const type = text(question.type);
  const selected = object(answer);
  const label = (item: JsonObject) => text(item.label) || text(item.symbol);
  if (type === "MULTIPLE_CHOICE" || type === "TAP_TO_COUNT" || type === "DRAG_DROP") {
    const options = array(question.options).map(object);
    const optionId = selected.optionId;
    const items = type === "MULTIPLE_CHOICE" ? options : array(question.objects).map(object);
    const chosen = type === "DRAG_DROP" ? new Set(array(selected.itemIds)) : new Set(array(selected.objectIds));
    return <div className="tc-question-preview-board" aria-label="Nội dung câu hỏi">
      {type === "MULTIPLE_CHOICE" && array(question.objects).length > 0 && <div className="tc-question-object-board">{array(question.objects).map((entry, index) => { const item = object(entry); return <span key={String(item.id ?? index)}><MathObjectArtwork symbol={text(item.symbol, label(item) || "block")}/></span>; })}</div>}
      <div className="tc-question-options">
      {items.map((item, index) => {
        const id = item.id;
        const isChosen = type === "MULTIPLE_CHOICE" ? id === optionId : chosen.has(id);
        return <span className={`${isChosen ? "is-chosen " : ""}${type !== "MULTIPLE_CHOICE" ? "is-object" : ""}`} key={String(id ?? index)}>
          {type !== "MULTIPLE_CHOICE" && <MathObjectArtwork symbol={text(item.symbol, label(item) || "block")} />}
          {label(item) || `Vật ${index + 1}`}
        </span>;
      })}
      {type !== "MULTIPLE_CHOICE" && <small>{question.targetCount ? `Mục tiêu: ${question.targetCount} vật` : text(question.dropZoneLabel)}</small>}
      </div></div>;
  }
  if (type === "FILL_BLANK") {
    const sequence = array(question.numberSequence);
    return <div className="tc-question-sequence">{sequence.length ? sequence.map((item, index) => <span key={index}>{item === null ? visibleValue(selected.value) : String(item)}</span>) : <strong>Điền số còn thiếu: {visibleValue(selected.value)}</strong>}</div>;
  }
  if (type === "ORDERING") {
    const numbers = array(selected.numbers).length ? array(selected.numbers) : array(question.orderingNumbers);
    return <div className="tc-question-sequence">{numbers.map((item, index) => <span key={index}>{String(item)}</span>)}</div>;
  }
  if (type === "MATCHING") return <div className="tc-question-match-columns"><div>{array(question.matchingLeftCards).map((entry, index) => <span key={index}>{label(object(entry))}</span>)}</div><CircleHelp aria-hidden="true" size={20}/><div>{array(question.matchingRightCards).map((entry, index) => <span key={index}>{label(object(entry))}</span>)}</div></div>;
  if (type === "SORTING") return <div className="tc-question-options">{array(question.objects).map((entry, index) => <span key={index}>{label(object(entry))}</span>)}{array(question.sortingCategories).map((entry, index) => <small key={`category-${index}`}>Nhóm: {label(object(entry))}</small>)}</div>;
  if (type === "PLACE_VALUE") {
    const target = number(question.displayedNumber);
    const tens = number(selected.tens);
    const units = number(selected.units);
    return <div className="tc-question-place-value"><span>Chục <strong>{tens ?? "?"}</strong></span><span>Đơn vị <strong>{units ?? "?"}</strong></span>{target !== null && <small>Số cần tách: {target}</small>}</div>;
  }
  if (type === "OPS_ACTIVITY") {
    const operation = object(question.operations);
    const left = number(operation.left);
    const right = number(operation.right);
    return <div className="tc-question-operation"><strong>{left ?? "?"} {text(operation.operator, "+")} {right ?? "?"} = {visibleValue(selected.value)}</strong><small>{text(question.instruction)}</small></div>;
  }
  const shownNumber = question.displayedNumber ?? question.listeningNumber;
  if (shownNumber !== undefined) return <div className="tc-question-number">{String(shownNumber)}</div>;
  return <div className="tc-question-options"><span>{text(question.title, "Nội dung câu hỏi đã lưu")}</span></div>;
}

/** The question as the child sees it, without answers: used as a small picture of an exercise. */
export function QuestionThumbnail({ question }: { question: unknown }) {
  return <QuestionVisual question={object(question)} />;
}

export const questionTypeLabel = (question: unknown) => QUESTION_TYPE_LABELS[text(object(question).type)] ?? "Câu hỏi";

export function TeacherQuestionPreview({ title, question: rawQuestion, answer, correctAnswer, correct, hints, answeredLabel = "Học sinh đã trả lời" }: {
  title?: string; question: unknown; answer?: unknown; correctAnswer?: unknown; correct?: boolean; hints?: TeacherAttemptReview["hints"]; answeredLabel?: string;
}) {
  const question = object(rawQuestion);
  const questionType = QUESTION_TYPE_LABELS[text(question.type)] ?? "Câu hỏi";
  return <section className="tc-question-review" aria-label="Câu hỏi đã làm">
    <div className="tc-question-review-head"><div><span>{questionType}</span><strong>{title || text(question.title, "Câu hỏi đã làm")}</strong></div>{correct !== undefined && <span className={`tc-question-result${correct ? " is-correct" : " is-wrong"}`}>{correct ? <Check aria-hidden="true" size={15}/> : <X aria-hidden="true" size={15}/>} {correct ? "Đúng" : "Chưa đúng"}</span>}</div>
    {text(question.instruction) && <p className="tc-question-instruction">{text(question.instruction)}</p>}
    <QuestionVisual question={question} answer={answer}/>
    {answer !== undefined && <dl className="tc-question-answers"><div><dt>{answeredLabel}</dt><dd>{answerLabel(question, answer)}</dd></div>{correctAnswer !== undefined && <div><dt>Đáp án</dt><dd>{answerLabel(question, correctAnswer)}</dd></div>}</dl>}
    {!!hints?.length && <details className="tc-question-hints"><summary>Gợi ý đã xem ({hints.length})</summary><ol>{hints.map((hint, index) => <li key={`${hint.requestedAt}-${index}`}><strong>{hint.source === "AI" ? "Gia sư AI" : "Gợi ý trong bài"}</strong><span>{readableHint(hint.content)}</span></li>)}</ol></details>}
  </section>;
}
