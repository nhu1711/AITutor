import { Check, CircleAlert, Clock3, Star } from "lucide-react";
import type { ParentActivity } from "../../../types/parent";
import { dayMonth, localDayOf } from "./dates";
import { parentTitle } from "../pages/parentFormat";

const time = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => dayMonth(localDayOf(iso));

/** One practice or assessment attempt; `withDate` adds the date when rows are not grouped by day. */
export function ActivityItem({ activity, withDate = false, skillName }: {
  activity: ParentActivity; withDate?: boolean; skillName?: string;
}) {
  const practice = activity.kind === "PRACTICE";
  const tone = !practice ? "test" : activity.correct === null ? "wait" : activity.correct ? "ok" : "no";
  const icon = !practice ? <Star size={18} aria-hidden="true" /> : activity.correct === null ? <Clock3 size={18} aria-hidden="true" />
    : activity.correct ? <Check size={18} aria-hidden="true" /> : <CircleAlert size={18} aria-hidden="true" />;
  const support = !practice || activity.hintCount === 0 ? null
    : `${activity.hintCount} gợi ý${activity.aiSupportCount ? ` (${activity.aiSupportCount} AI)` : ""}`;
  const result = practice
    ? (activity.correct === null ? "Chưa chấm" : activity.correct ? "Đúng" : "Chưa đúng")
    : activity.totalCount === null ? "Chưa có kết quả" : `Đúng ${activity.correctCount}/${activity.totalCount} câu`;
  const meta = [practice ? "Luyện tập" : "Đánh giá", withDate ? `${day(activity.occurredAt)} ${time(activity.occurredAt)}` : time(activity.occurredAt),
    skillName, support].filter(Boolean).join(" · ");
  return (
    <div className="ph-ev">
      <span className={`ic ${tone}`}>{icon}</span>
      <div className="grow"><b>{parentTitle(activity.title)}</b><small>{meta}</small></div>
      <span className="end">{result}</span>
    </div>
  );
}
