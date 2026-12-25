import type { ParentActivity, ParentAssignment, ParentSkillProgress } from "../../../types/parent";
import { dayMonth, localDayOf } from "./dates";
import { localDateInput } from "../../teacher-parent/components";

export const activeDays = (activities: ParentActivity[]) => new Set(activities.map((item) => localDayOf(item.occurredAt))).size;

/** Practice outcomes: solved alone, solved after a hint, not yet correct. Ungraded attempts are left out. */
export function practiceBreakdown(activities: ParentActivity[]) {
  const practice = activities.filter((item) => item.kind === "PRACTICE" && item.correct !== null);
  return {
    alone: practice.filter((item) => item.correct && item.hintCount === 0).length,
    withHint: practice.filter((item) => item.correct && item.hintCount > 0).length,
    wrong: practice.filter((item) => item.correct === false).length,
    graded: practice.length,
  };
}

/** Skills to look at first: current Mastery still developing, or activity recorded without Mastery yet. */
export function needsAttention(skill: ParentSkillProgress) {
  return skill.masteryLevel === "DEVELOPING"
    || (skill.masteryLevel === "NOT_STARTED" && (skill.practiceAttempts > 0 || skill.completedAssessments > 0));
}

const LEVEL_ORDER: Record<string, number> = { DEVELOPING: 0, NEARLY_MASTERED: 1, MASTERED: 2, NOT_STARTED: 3 };
export const bySkillPriority = (a: ParentSkillProgress, b: ParentSkillProgress) =>
  Number(needsAttention(b)) - Number(needsAttention(a))
  || (LEVEL_ORDER[a.masteryLevel] ?? 9) - (LEVEL_ORDER[b.masteryLevel] ?? 9)
  || (b.practiceAttempts + b.completedAssessments) - (a.practiceAttempts + a.completedAssessments);

export const skillTouched = (skill: ParentSkillProgress) =>
  skill.masteryLevel !== "NOT_STARTED" || skill.practiceAttempts > 0 || skill.completedAssessments > 0;

export function dueInfo(item: Pick<ParentAssignment, "dueAt" | "status">) {
  if (!item.dueAt) return { month: "", day: "–", text: "Không đặt hạn", late: false, soon: false };
  const due = new Date(item.dueAt);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const dueDay = new Date(due); dueDay.setHours(0, 0, 0, 0);
  const days = Math.round((dueDay.getTime() - start.getTime()) / 86_400_000);
  const done = item.status === "COMPLETED";
  const text = done ? `Hạn ${dayMonth(localDateInput(due))}`
    : days < 0 ? "Đã quá hạn" : days === 0 ? "Hạn hôm nay" : days === 1 ? "Hạn ngày mai" : `Còn ${days} ngày`;
  return { month: `Th${due.getMonth() + 1}`, day: String(due.getDate()), text, late: !done && days <= 0, soon: !done && days <= 2 };
}

export const upcoming = (items: ParentAssignment[]) => items
  .filter((item) => item.status !== "COMPLETED")
  .sort((a, b) => (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity));

const joinVi = (parts: string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} và ${parts[parts.length - 1]}`);

/** "13 phút" / "1 giờ 5 phút"; nothing for less than a minute. */
export function studyMinutes(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "";
  return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ""}`;
}

/**
 * One friendly sentence about what the child did, naming only what really happened
 * ("Bảo Anh đã học 13 phút và làm 3 bài kiểm tra."), never "0 lượt, 0 đúng".
 */
export function activitySentence(name: string, facts: { studyMs?: number; practice: number; correct: number; assessments: number }, when = "") {
  const parts: string[] = [];
  const time = studyMinutes(facts.studyMs ?? 0);
  if (time) parts.push(`học ${time}`);
  if (facts.practice > 0) parts.push(`luyện tập ${facts.practice} lượt (đúng ${facts.correct})`);
  if (facts.assessments > 0) parts.push(`làm ${facts.assessments} bài kiểm tra`);
  const lead = when ? `${when}: ` : "";
  return parts.length ? `${lead}${name} đã ${joinVi(parts)}.` : `${lead}${name} chưa có hoạt động nào được ghi lại.`;
}
