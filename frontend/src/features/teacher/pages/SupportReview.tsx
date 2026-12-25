import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clock, RotateCcw, Send } from "lucide-react";
import type { TeacherRecommendation, TeacherSuggestionRef } from "../../../types/teacher";
import { ConfirmDialog } from "../../teacher-parent/components";
import { teacherApi } from "../api/teacherApi";
import { dayMonth } from "../campus/dates";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { confirmSimilarAssignment, SimilarAssignmentConfirmationRequired, similarAssignmentDetail } from "./confirmSimilarAssignment";
import { ExercisePicker, ExerciseThumb } from "./ExercisePicker";

type Decision = "ACCEPTED" | "MODIFIED" | "REJECTED";
export type ReviewRequest = { items: TeacherSuggestionRef[]; decision: Decision; exerciseId?: number };
/** Which exercise the teacher picked to replace the wrong question, by suggestion. */
export type Swaps = Record<string, number>;

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Có lỗi xảy ra.");

type Suggestion = Pick<TeacherRecommendation, "studentId" | "exerciseId" | "attemptId">;
/** One suggestion = one wrong question of one student (answered wrongly in one attempt). */
export const suggestionKey = (item: Suggestion) => `${item.studentId}:${item.exerciseId}:${item.attemptId}`;
export const contextLabel = (context: string) => (context === "ASSESSMENT" ? "kiểm tra" : "luyện tập");

/**
 * Suggestions are worked out from the latest answers every time they are read, so refreshing is just reading again.
 * The support pages do it when they open and on demand ("Cập nhật").
 */
export function useSupportRefresh(classId: number | null) {
  const cache = useQueryClient();
  const [pending, setPending] = useState(false);
  const refresh = useCallback(async () => {
    setPending(true);
    try {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classId] }),
        cache.invalidateQueries({ queryKey: ["teacher", "current-errors", classId] }),
      ]);
    } finally { setPending(false); }
  }, [cache, classId]);
  return { refresh, pending };
}

/** Approve (or skip) suggestions in one step; asks before assigning something similar to a recent assignment (BR-19). */
export function useRecommendationReview(classId: number, notify: (text: string) => void) {
  const cache = useQueryClient();
  const [similar, setSimilar] = useState<{ message: string; request: ReviewRequest } | null>(null);
  const mutation = useMutation({
    mutationFn: async ({ request, confirmed }: { request: ReviewRequest; confirmed: boolean }) => {
      const call = (ok: boolean) => teacherApi.reviewRecommendationGroup(classId, request, ok);
      if (request.decision === "REJECTED" || confirmed) await call(confirmed);
      else await confirmSimilarAssignment(call);
      return request.decision;
    },
    onSuccess: async (decision) => {
      setSimilar(null);
      notify(decision === "REJECTED" ? "Đã bỏ qua đề xuất." : "Đã giao bài ôn tập.");
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classId] }),
        cache.invalidateQueries({ queryKey: ["teacher", classId, "assignments"] }),
      ]);
    },
    onError: (error, variables) => {
      if (error instanceof SimilarAssignmentConfirmationRequired) setSimilar({ message: error.message, request: variables.request });
      else notify(errorText(error));
    },
  });
  const dialog = <ConfirmDialog open={similar !== null} title="Có bài giao tương tự" confirmLabel="Vẫn giao bài" cancelLabel="Quay lại" busy={mutation.isPending}
    onCancel={() => setSimilar(null)} onConfirm={() => { if (similar) mutation.mutate({ request: similar.request, confirmed: true }); }}>
    {similar && <pre className="tc-similar-warning">{similarAssignmentDetail(similar.message)}</pre>}
  </ConfirmDialog>;
  return { submit: (request: ReviewRequest) => mutation.mutate({ request, confirmed: false }), busy: mutation.isPending, dialog };
}

const refOf = (item: TeacherRecommendation, swaps: Swaps): TeacherSuggestionRef => {
  const picked = swaps[suggestionKey(item)];
  return { studentId: item.studentId, exerciseId: item.exerciseId, attemptId: item.attemptId, ...(picked && picked !== item.suggestedExerciseId ? { assignExerciseId: picked } : {}) };
};

/**
 * Sticky bar: how many wrong questions are about to be reviewed and the two actions. In a group the teacher can also pick one
 * exercise everybody redoes; otherwise each child redoes the question they got wrong (or the one picked on its card).
 */
export function ReviewBar({ classId, chosen, swaps = {}, emptyText, busy, onSubmit, canShare = false }: {
  classId: number; chosen: TeacherRecommendation[]; swaps?: Swaps; emptyText: string; busy: boolean; canShare?: boolean;
  onSubmit: (request: ReviewRequest) => void;
}) {
  const [shared, setShared] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const first = chosen[0];
  const sameSkill = first !== undefined && chosen.every((item) => item.skillCode === first.skillCode);
  const choices = sameSkill ? first.exerciseChoices : [];
  const sharedPick = canShare && shared !== null && choices.some((item) => item.id === shared) ? shared : null;
  const items = chosen.map((item) => refOf(item, swaps));
  const modified = sharedPick !== null || items.some((item) => item.assignExerciseId !== undefined);
  const students = new Set(chosen.map((item) => item.studentId)).size;
  return <div className="tv4-bar" role="status">
    <span>{first ? <>Đã chọn <b>{chosen.length} câu ôn</b> · {students} em
      {canShare && sameSkill && choices.length > 1 && <>{" · "}<button type="button" className="tv4-link" onClick={() => setPicking(true)}>
        Bài ôn: {sharedPick !== null ? choices.find((item) => item.id === sharedPick)?.title : "theo gợi ý riêng của từng em"}</button></>}</> : emptyText}</span>
    <span className="tv4-bar-actions">
      <button type="button" className="tv4-link" disabled={!items.length || busy} onClick={() => onSubmit({ items, decision: "REJECTED" })}>Bỏ qua</button>
      <button type="button" className="tv4-btn" disabled={!items.length || busy}
        onClick={() => onSubmit({ items, decision: modified ? "MODIFIED" : "ACCEPTED", ...(sharedPick !== null ? { exerciseId: sharedPick } : {}) })}>
        <Send aria-hidden="true" size={17} />Giao ôn tập</button>
    </span>
    {picking && <ExercisePicker classId={classId} choices={choices} selectedId={sharedPick} sharedLabel="Theo gợi ý riêng của từng em"
      onPick={setShared} onClose={() => setPicking(false)} />}
  </div>;
}

/** One question the student got wrong and the review suggested for it: a picture, where it was wrong, and a way to swap the exercise. */
export function SuggestionCard({ classId, item, checked, picked, onToggle, onSwap }: {
  classId: number; item: TeacherRecommendation; checked: boolean; picked: number | undefined; onToggle: () => void; onSwap: (exerciseId: number | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  const shownId = picked ?? item.suggestedExerciseId;
  const swapped = shownId !== item.suggestedExerciseId;
  const shownTitle = item.exerciseChoices.find((choice) => choice.id === shownId)?.title ?? item.suggestedExerciseTitle;
  return <article className={`tv4-sug${checked ? " is-checked" : ""}`}>
    <label className="tv4-sug-check"><input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Chọn ${item.exerciseTitle}`} /></label>
    <ExerciseThumb classId={classId} exerciseId={shownId} />
    <h3>{shownTitle}</h3>
    <p className="tv4-sug-lesson">{stripSkillCode(item.lessonTitle)}</p>
    <p className="tv4-sug-wrong">Câu em sai: <b>{item.exerciseTitle}</b></p>
    <span className={`tv4-src tv4-src--${item.context === "ASSESSMENT" ? "test" : "practice"}`}>
      <Clock aria-hidden="true" size={12} />Sai khi {contextLabel(item.context)}{item.observedAt ? ` · ${dayMonth(item.observedAt)}` : ""}</span>
    {swapped && <span className="tv4-sug-swap">Bạn đã đổi bài gợi ý</span>}
    {item.exerciseChoices.length > 1 && <button type="button" className="tv4-link tv4-sug-change" onClick={() => setPicking(true)}>
      <RotateCcw aria-hidden="true" size={13} />{swapped ? "Chọn bài khác" : "Đổi bài ôn"}</button>}
    {picking && <ExercisePicker classId={classId} choices={item.exerciseChoices} selectedId={shownId} wrongId={item.exerciseId}
      onPick={(id) => onSwap(id === item.suggestedExerciseId ? null : id)} onClose={() => setPicking(false)} />}
  </article>;
}
