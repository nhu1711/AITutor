import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import type { TeacherRecommendation } from "../../../types/teacher";
import { ConfirmDialog } from "../../teacher-parent/components";
import { teacherApi } from "../api/teacherApi";
import { confirmSimilarAssignment, SimilarAssignmentConfirmationRequired } from "./confirmSimilarAssignment";

type Decision = "ACCEPTED" | "MODIFIED" | "REJECTED";
type Request = { ids: number[]; decision: Decision; swapTo?: number };

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Có lỗi xảy ra.");

/** Approve (or skip) recommendations in one step; asks before assigning something similar to a recent assignment (BR-19). */
export function useRecommendationReview(classId: number, recommendations: TeacherRecommendation[], notify: (text: string) => void) {
  const cache = useQueryClient();
  const [similar, setSimilar] = useState<{ message: string; request: Request } | null>(null);
  const mutation = useMutation({
    mutationFn: async ({ request, confirmed }: { request: Request; confirmed: boolean }) => {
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
    {similar && <pre className="tc-similar-warning">{similar.message}</pre>}
  </ConfirmDialog>;
  return { submit: (request: Request) => mutation.mutate({ request, confirmed: false }), busy: mutation.isPending, dialog };
}

/** Sticky bar: which recommendations are about to be assigned, the exercise (swappable for one skill) and the two actions. */
export function ReviewBar({ chosen, emptyText, busy, onSubmit }: {
  chosen: TeacherRecommendation[]; emptyText: string; busy: boolean; onSubmit: (request: Request) => void;
}) {
  const [exerciseId, setExerciseId] = useState<number | null>(null);
  const first = chosen[0];
  // One exercise per skill: the teacher can swap it only when everyone chosen shares the same skill.
  const sameSkill = first !== undefined && chosen.every((item) => item.skillCode === first.skillCode);
  const selected = sameSkill && first.exerciseChoices.some((item) => item.id === exerciseId) ? exerciseId : null;
  const modified = selected !== null && selected !== first.suggestedExerciseId;
  const ids = chosen.map((item) => item.id);
  return <div className="tv4-bar" role="status">
    <span>{first ? <>Đã chọn <b>{chosen.length} em</b> · Bài ôn:{" "}
      {sameSkill && first.exerciseChoices.length > 1
        ? <select aria-label="Bài ôn tập" value={selected ?? first.suggestedExerciseId} onChange={(event) => setExerciseId(Number(event.target.value))}>
            {first.exerciseChoices.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
        : <b>{first.suggestedExerciseTitle}</b>}</> : emptyText}</span>
    <span className="tv4-bar-actions">
      <button type="button" className="tv4-link" disabled={!ids.length || busy} onClick={() => onSubmit({ ids, decision: "REJECTED" })}>Bỏ qua</button>
      <button type="button" className="tv4-btn" disabled={!ids.length || busy}
        onClick={() => onSubmit({ ids, decision: modified ? "MODIFIED" : "ACCEPTED", swapTo: modified ? selected : undefined })}>
        <Send aria-hidden="true" size={17} />Giao ôn tập</button>
    </span>
  </div>;
}
