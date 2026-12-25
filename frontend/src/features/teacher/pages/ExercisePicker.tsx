import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { teacherApi } from "../api/teacherApi";
import { QuestionThumbnail, questionTypeLabel } from "./TeacherQuestionPreview";

/** A small picture of an exercise (its own question, scaled down) so the teacher chooses by what the child will see. */
export function ExerciseThumb({ classId, exerciseId }: { classId: number; exerciseId: number }) {
  const preview = useQuery({
    queryKey: ["teacher", "exercise-preview", classId, exerciseId],
    queryFn: () => teacherApi.contentPreview(classId, exerciseId, "EXERCISE"),
    staleTime: 10 * 60_000,
  });
  const question = preview.data?.questions[0]?.question;
  return <span className="tv4-thumb" aria-hidden="true">
    {question ? <span className="tv4-thumb-scale"><QuestionThumbnail question={question} /></span> : <span className="tv4-thumb-wait" />}
    {question ? <span className="tv4-thumb-type">{questionTypeLabel(question)}</span> : null}
  </span>;
}

export type ExerciseChoice = { id: number; title: string };

/**
 * Pick the exercise a child redoes, from pictures instead of a list of names (many exercises share a title).
 * `wrongId` is the question the child got wrong; `sharedLabel` adds the "everyone redoes their own question" choice.
 */
export function ExercisePicker({ classId, choices, selectedId, wrongId, sharedLabel, onPick, onClose }: {
  classId: number; choices: ExerciseChoice[]; selectedId: number | null; wrongId?: number; sharedLabel?: string;
  onPick: (id: number | null) => void; onClose: () => void;
}) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return <div className="tv4-overlay" onClick={onClose}>
    <div className="tv4-dialog tv4-dialog--wide" role="dialog" aria-modal="true" aria-label="Chọn bài ôn" onClick={(event) => event.stopPropagation()}>
      <header><div><h2>Chọn bài ôn</h2><p className="is-ok">Bấm vào bài em sẽ làm lại</p></div>
        <button type="button" className="tv4-dialog-close" aria-label="Đóng" onClick={onClose}><X aria-hidden="true" size={20} /></button></header>
      {sharedLabel && <button type="button" className={`tv4-pick-own${selectedId === null ? " is-picked" : ""}`} onClick={() => { onPick(null); onClose(); }}>
        {selectedId === null && <Check aria-hidden="true" size={16} />}{sharedLabel}</button>}
      <div className="tv4-pick-grid">{choices.map((choice) => <button type="button" key={choice.id}
        className={`tv4-pick${selectedId === choice.id ? " is-picked" : ""}`} aria-pressed={selectedId === choice.id}
        onClick={() => { onPick(choice.id); onClose(); }}>
        <ExerciseThumb classId={classId} exerciseId={choice.id} />
        <span className="tv4-pick-title">{choice.title}</span>
        {choice.id === wrongId && <span className="tv4-pick-wrong">Câu em làm sai</span>}
        {selectedId === choice.id && <span className="tv4-pick-check"><Check aria-hidden="true" size={15} /></span>}
      </button>)}</div>
    </div>
  </div>;
}
