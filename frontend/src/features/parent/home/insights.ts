import type { ParentActivity, ParentAssignment, ParentSkillProgress } from "../../../types/parent";
import type { BarDatum } from "./charts";
import { dayMonth, eachDay, localDayOf, weekdayShort } from "./dates";
import { localDateInput } from "../../teacher-parent/components";

/** Activities per local day; ranges longer than a month are grouped by 7 days to keep the chart readable. */
export function activityBars(activities: ParentActivity[], from: string, to: string): BarDatum[] {
  const days = eachDay(from, to);
  const count = new Map<string, { practice: number; assessment: number }>();
  for (const item of activities) {
    const day = localDayOf(item.occurredAt);
    const entry = count.get(day) ?? { practice: 0, assessment: 0 };
    if (item.kind === "ASSESSMENT") entry.assessment += 1; else entry.practice += 1;
    count.set(day, entry);
  }
  const todayKey = localDateInput(new Date());
  if (days.length <= 31) {
    return days.map((day) => {
      const entry = count.get(day) ?? { practice: 0, assessment: 0 };
      const label = day === todayKey ? "Hôm nay" : days.length <= 7 ? weekdayShort(day) : dayMonth(day);
      return { key: day, label, title: `${weekdayShort(day)} ${dayMonth(day)}`, ...entry };
    });
  }
  const weeks: BarDatum[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    const sum = chunk.reduce((acc, day) => {
      const entry = count.get(day);
      return { practice: acc.practice + (entry?.practice ?? 0), assessment: acc.assessment + (entry?.assessment ?? 0) };
    }, { practice: 0, assessment: 0 });
    weeks.push({ key: chunk[0], label: dayMonth(chunk[0]), title: `${dayMonth(chunk[0])} – ${dayMonth(chunk[chunk.length - 1])}`, ...sum });
  }
  return weeks;
}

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

export function skillSummary(skill: ParentSkillProgress) {
  const parts: string[] = [];
  if (skill.practiceAttempts) parts.push(`Đúng ${skill.practiceCorrect}/${skill.practiceAttempts} lượt luyện tập`);
  if (skill.latestAssessmentTotal !== null) parts.push(`Bài kiểm tra gần nhất: đúng ${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal} câu`);
  return parts.join(" · ") || "Chưa có lượt làm trong khoảng này";
}

export function skillStatus(skill: ParentSkillProgress) {
  if (skill.practiceAttempts > 0 && skill.completedAssessments === 0)
    return `Đã luyện ${skill.practiceAttempts} lượt, chưa làm bài kiểm tra`;
  if (skill.masteryLevel === "NOT_STARTED" && skill.completedAssessments > 0)
    return "Đã làm bài kiểm tra, chưa xác định mức";
  return ({ MASTERED: "Đã thành thạo", NEARLY_MASTERED: "Gần thành thạo", DEVELOPING: "Đang phát triển", NOT_STARTED: "Chưa bắt đầu" } as const)[skill.masteryLevel]
    ?? "Chưa xác định mức";
}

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
