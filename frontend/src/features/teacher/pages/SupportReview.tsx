import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import type { TeacherRecommendation } from "../../../types/teacher";
import { ConfirmDialog } from "../../teacher-parent/components";
import { teacherApi } from "../api/teacherApi";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { confirmSimilarAssignment, SimilarAssignmentConfirmationRequired, similarAssignmentDetail } from "./confirmSimilarAssignment";

type Decision = "ACCEPTED" | "MODIFIED" | "REJECTED";
export type ReviewRequest = { ids: number[]; decision: Decision; swapTo?: number };

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Có lỗi xảy ra.");

/**
 * Wrong questions are recorded as soon as the child answers, so the suggestions are brought up to date with
 * the latest answers whenever a support page opens, and again on demand ("Cập nhật").
 */
export function useSuggestionRefresh(classId: number | null, enabled: boolean, notify: (text: string) => void) {
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => teacherApi.refreshRecommendations(classId ?? 0),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classId] }),
        cache.invalidateQueries({ queryKey: ["teacher", "current-errors", classId] }),
      ]);
    },
    onError: (error) => notify(errorText(error)),
  });
  const refreshedFor = useRef<number | null>(null);
  const { mutate } = mutation;
  useEffect(() => {
    if (!enabled || classId === null || refreshedFor.current === classId) return;
    refreshedFor.current = classId;
    mutate();
  }, [enabled, classId, mutate]);
  return mutation;
}

/** Approve (or skip) recommendations in one step; asks before assigning something similar to a recent assignment (BR-19). */
export function useRecommendationReview(classId: number, recommendations: TeacherRecommendation[], notify: (text: string) => void) {
  const cache = useQueryClient();
  const [similar, setSimilar] = useState<{ message: string; request: ReviewRequest } | null>(null);
  const mutation = useMutation({
    mutationFn: async ({ request, confirmed }: { request: ReviewRequest; confirmed: boolean }) => {
      // The API groups one exercise per skill, so send one batch per skill.
      const bySkill = new Map<string, number[]>();
      for (const id of request.ids) {
        const skill = recommendations.find((item) => item.id === id)?.skillCode ?? "";
        bySkill.set(skill, [...(bySkill.get(skill) ?? []), id]);
      }
      for (const batch of bySkill.values()) {
        const call = (ok: boolean) => teacherApi.reviewRecommendationGroup(classId, {
          recommendationIds: batch, decision: request.decision, ...(request.swapTo ? { exerciseId: request.swapTo } : {}),
        }, ok);
        if (request.decision === "REJECTED" || confirmed) await call(confirmed);
        else await confirmSimilarAssignment(call);
      }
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

/**
 * Sticky bar: which recommendations are about to be assigned, the exercise and the two actions. When the students
 * chosen got different questions wrong, each of them redoes their own question unless the teacher picks one shared exercise.
 */
export function ReviewBar({ chosen, emptyText, busy, onSubmit }: {
  chosen: TeacherRecommendation[]; emptyText: string; busy: boolean; onSubmit: (request: ReviewRequest) => void;
}) {
  const [exerciseId, setExerciseId] = useState<number | null>(null);
  const first = chosen[0];
  // One exercise per skill: the teacher can swap it only when everyone chosen shares the same skill.
  const sameSkill = first !== undefined && chosen.every((item) => item.skillCode === first.skillCode);
  const mixed = sameSkill && chosen.some((item) => item.suggestedExerciseId !== first.suggestedExerciseId);
  const selected = sameSkill && first.exerciseChoices.some((item) => item.id === exerciseId) ? exerciseId : null;
  const modified = selected !== null && (mixed || selected !== first.suggestedExerciseId);
  const ids = chosen.map((item) => item.id);
  return <div className="tv4-bar" role="status">
    <span>{first ? <>Đã chọn <b>{new Set(chosen.map((item) => item.studentId)).size} em</b> · {sameSkill ? <>Bài ôn:{" "}
      {first.exerciseChoices.length > 1
        ? <select aria-label="Bài ôn tập" value={selected ?? (mixed ? "" : first.suggestedExerciseId)}
            onChange={(event) => setExerciseId(event.target.value ? Number(event.target.value) : null)}>
            {mixed && <option value="">Mỗi em làm lại câu đã sai</option>}
            {first.exerciseChoices.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        : <b>{first.suggestedExerciseTitle}</b>}</> : <b>{chosen.length} bài ôn theo từng kỹ năng</b>}</> : emptyText}</span>
    <span className="tv4-bar-actions">
      <button type="button" className="tv4-link" disabled={!ids.length || busy} onClick={() => onSubmit({ ids, decision: "REJECTED" })}>Bỏ qua</button>
      <button type="button" className="tv4-btn" disabled={!ids.length || busy}
        onClick={() => onSubmit({ ids, decision: modified ? "MODIFIED" : "ACCEPTED", swapTo: modified ? selected : undefined })}>
        <Send aria-hidden="true" size={17} />Giao ôn tập</button>
    </span>
  </div>;
}
/** One suggested review for a single student: the skill, why, which exercise (swappable) and the two actions. */
export function RecommendationCard({ rec, busy, onSubmit }: { rec: TeacherRecommendation; busy: boolean; onSubmit: (request: ReviewRequest) => void }) {
  const [exerciseId, setExerciseId] = useState(rec.suggestedExerciseId);
  const modified = exerciseId !== rec.suggestedExerciseId;
  return <article className="tv4-rec-card">
    <h3>{stripSkillCode(rec.skillName)}</h3>
    <p className="tv4-rec-why">Còn {rec.wrongQuestionCount} câu đang sai</p>
    <p className="tv4-rec-exercise">Bài ôn:{" "}
      {rec.exerciseChoices.length > 1
        ? <select aria-label={`Bài ôn tập cho ${stripSkillCode(rec.skillName)}`} value={exerciseId} onChange={(event) => setExerciseId(Number(event.target.value))}>
            {rec.exerciseChoices.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        : <b>{rec.suggestedExerciseTitle}</b>}</p>
    <div className="tv4-rec-actions">
      <button type="button" className="tv4-link" disabled={busy} onClick={() => onSubmit({ ids: [rec.id], decision: "REJECTED" })}>Bỏ qua</button>
      <button type="button" className="tv4-btn" disabled={busy}
        onClick={() => onSubmit({ ids: [rec.id], decision: modified ? "MODIFIED" : "ACCEPTED", swapTo: modified ? exerciseId : undefined })}>
        <Send aria-hidden="true" size={17} />Giao ôn tập</button>
    </div>
  </article>;
}
