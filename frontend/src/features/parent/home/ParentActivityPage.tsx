import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Sticker } from "../../teacher/campus/Sticker";
import { localDateInput } from "../../teacher-parent/components";
import { parentApi } from "../api/parentApi";
import { errorMessage } from "../pages/parentFormat";
import type { ParentActivity } from "../../../types/parent";
import { ActivityItem } from "./ActivityItem";
import { ChildGate } from "./ChildGate";
import { useCatLine, useChildData } from "./ParentHomeContext";
import { RangePicker } from "./RangePicker";
import { dayMonth, localDayOf, weekdayShort } from "./dates";

const SCALE = ["#f1eef6", "#ffe0cc", "#ffb98f", "#ff8a4c", "#e2602c"];
const level = (count: number) => (count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4);
const PAGE = 20;

function MonthCalendar({ studentId }: { studentId: number }) {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const from = localDateInput(first);
  const to = localDateInput(last < today ? last : today);
  const month = useQuery({
    queryKey: ["parent", "progress", studentId, from, to],
    queryFn: () => parentApi.progress(studentId, from, to),
  });
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of month.data?.activities ?? []) map.set(localDayOf(item.occurredAt), (map.get(localDayOf(item.occurredAt)) ?? 0) + 1);
    return map;
  }, [month.data]);
  const lead = (first.getDay() + 6) % 7;
  const todayKey = localDateInput(today);
  const days = Array.from({ length: last.getDate() }, (_, i) => localDateInput(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  const studied = days.filter((day) => counts.get(day)).length;

  return (
    <section className="panel">
      <div className="panelTitle spread">
        <h2><span className="sectionName"><Sticker name="clock" />Tháng {first.getMonth() + 1}</span></h2>
        <div className="ph-monthnav">
          <button type="button" className="round" aria-label="Tháng trước" onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="round" aria-label="Tháng sau" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      {month.error ? <p role="alert">{errorMessage(month.error)}</p> : <>
        <div className="ph-cal" role="grid" aria-label={`Số lượt học mỗi ngày trong tháng ${first.getMonth() + 1}`}>
          {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((name) => <span key={name} aria-hidden="true">{name}</span>)}
          {Array.from({ length: lead }, (_, i) => <i key={`b${i}`} className="blank" aria-hidden="true" />)}
          {days.map((day) => {
            const count = counts.get(day) ?? 0;
            const future = day > todayKey;
            return (
              <i key={day} role="gridcell" title={`${weekdayShort(day)} ${dayMonth(day)}: ${count} lượt`}
                aria-label={`${dayMonth(day)}: ${count} lượt`}
                className={`l${level(count)}${day === todayKey ? " today" : ""}${future ? " future" : ""}`}>
                {Number(day.slice(8))}
              </i>
            );
          })}
        </div>
        <div className="ph-scale ph-note">
          <span>{month.data ? `Học ${studied} ngày` : "Đang tải…"}</span>
          <span aria-hidden="true">Ít {SCALE.map((color) => <i key={color} style={{ background: color }} />)} Nhiều</span>
        </div>
      </>}
    </section>
  );
}

const dayHeading = (day: string) => {
  const today = localDateInput(new Date());
  const yesterday = localDateInput(new Date(Date.now() - 86_400_000));
  if (day === today) return "Hôm nay";
  if (day === yesterday) return `Hôm qua · ${dayMonth(day)}`;
  return `${weekdayShort(day)} · ${dayMonth(day)}`;
};

export function ParentActivityPage() {
  const { studentId, progress, report } = useChildData();
  const [kind, setKind] = useState<"ALL" | "PRACTICE" | "ASSESSMENT">("ALL");
  const [shown, setShown] = useState(PAGE);
  const skillNames = useMemo(() => new Map((progress.data?.skills ?? []).map((s) => [s.skillCode, s.skillName])), [progress.data]);
  const list = useMemo(() => (progress.data?.activities ?? []).filter((item) => kind === "ALL" || item.kind === kind), [progress.data, kind]);
  const groups = useMemo(() => {
    const out: { day: string; items: ParentActivity[] }[] = [];
    for (const item of list.slice(0, shown)) {
      const day = localDayOf(item.occurredAt);
      if (out[out.length - 1]?.day !== day) out.push({ day, items: [] });
      out[out.length - 1].items.push(item);
    }
    return out;
  }, [list, shown]);
  const practice = (progress.data?.activities ?? []).filter((item) => item.kind === "PRACTICE");
  const hinted = practice.filter((item) => item.hintCount > 0).length;
  useCatLine("Ô lịch càng cam đậm là hôm đó con học càng nhiều!");

  return (
    <ChildGate>
      <div className="ph-grid side">
        <div className="ph-col">
          {studentId !== null && <MonthCalendar key={studentId} studentId={studentId} />}
          <section className="panel">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="support" />Gợi ý và trợ lý AI</span></h2></div>
            <div className="ph-stat"><span>Lượt luyện tập có dùng gợi ý</span><b>{progress.data ? `${hinted}/${practice.length}` : "…"}</b></div>
            <div className="ph-stat"><span>Lần hỏi trợ lý AI</span><b>{report.data?.aiSupportUses ?? "…"}</b></div>
            <div className="ph-stat"><span>Bài đánh giá tự làm</span><b>{report.data?.completedAssessments ?? "…"}</b></div>
          </section>
        </div>
        <section className="panel">
          <div className="panelTitle spread">
            <h2><span className="sectionName"><Sticker name="school" />Nhật ký học</span></h2>
            <div className="ph-tabs" role="group" aria-label="Loại hoạt động">
              {([["ALL", "Tất cả"], ["PRACTICE", "Luyện tập"], ["ASSESSMENT", "Đánh giá"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={kind === value} onClick={() => { setKind(value); setShown(PAGE); }}>{label}</button>
              ))}
            </div>
          </div>
          <div style={{ marginBottom: 6 }}><RangePicker /></div>
          {progress.isLoading ? <p className="muted">Đang tải…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p>
            : !list.length ? <p className="ph-empty">Chưa có hoạt động trong khoảng này.</p>
            : groups.map((group) => (
              <div key={group.day}>
                <h3 className="ph-dayhead">{dayHeading(group.day)}</h3>
                {group.items.map((item) => (
                  <ActivityItem key={`${item.kind}-${item.activityId}`} activity={item}
                    skillName={skillNames.get(item.skillCodes.split(",")[0]?.trim())} />
                ))}
              </div>
            ))}
          {list.length > shown && (
            <div className="ph-more"><button type="button" className="link" onClick={() => setShown(shown + PAGE)}>Xem thêm</button></div>
          )}
        </section>
      </div>
    </ChildGate>
  );
}
