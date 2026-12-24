import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { localDateInput } from "../../teacher-parent/components";
import { parentApi } from "../api/parentApi";
import { errorMessage, parentTitle } from "../pages/parentFormat";
import type { ParentActivity } from "../../../types/parent";
import { ChildGate } from "./ChildGate";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { dayMonth, localDayOf, weekdayShort } from "./dates";

const SCALE = ["#f4f6ff", "#d6e4ff", "#9bbcff", "#4f86f7", "#2563eb"];
const level = (count: number) => (count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4);
const PAGE = 20;

function MonthCalendar({ studentId, selectedDay, from: rangeFrom, to: rangeTo, onSelectDay }: {
  studentId: number; selectedDay: string | null; from: string; to: string; onSelectDay: (day: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const monthFrom = localDateInput(first);
  const monthTo = localDateInput(last < today ? last : today);
  const month = useQuery({
    queryKey: ["parent", "progress", studentId, monthFrom, monthTo],
    queryFn: () => parentApi.progress(studentId, monthFrom, monthTo),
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
              <button type="button" key={day} role="gridcell" aria-pressed={selectedDay === day} title={`${weekdayShort(day)} ${dayMonth(day)}: ${count} lượt`}
                aria-label={`${dayMonth(day)}: ${count} lượt`}
                className={`l${level(count)}${day === todayKey ? " today" : ""}${future ? " future" : ""}`}
                disabled={future || day < rangeFrom || day > rangeTo} onClick={() => onSelectDay(day)}>
                {Number(day.slice(8))}
              </button>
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
  const { studentId, child, progress, report, from, to } = useChildData();
  const [kind, setKind] = useState<"ALL" | "PRACTICE" | "ASSESSMENT">("ALL");
  const [shown, setShown] = useState(PAGE);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  useEffect(() => { setSelectedDay(null); setShown(PAGE); }, [from, to]);
  const allActivities = progress.data?.activities ?? [];
  const list = useMemo(() => (progress.data?.activities ?? []).filter((item) => (kind === "ALL" || item.kind === kind)
    && (!selectedDay || localDayOf(item.occurredAt) === selectedDay)), [progress.data, kind, selectedDay]);
  const groups = useMemo(() => {
    const days = new Map<string, Map<string, ParentActivity[]>>();
    for (const item of list.slice(0, shown)) {
      const day = localDayOf(item.occurredAt);
      const titled = days.get(day) ?? new Map<string, ParentActivity[]>();
      titled.set(item.title, [...(titled.get(item.title) ?? []), item]);
      days.set(day, titled);
    }
    return [...days].map(([day, titles]) => ({ day, titles: [...titles] }));
  }, [list, shown]);
  const knownSkills = useMemo(() => new Set((progress.data?.skills ?? []).map((skill) => skill.skillCode)), [progress.data]);
  const practice = (progress.data?.activities ?? []).filter((item) => item.kind === "PRACTICE");
  const hinted = practice.filter((item) => item.hintCount > 0).length;
  const selectedPractice = list.filter((item) => item.kind === "PRACTICE");
  const selectedAssessments = list.filter((item) => item.kind === "ASSESSMENT");
  const selectedCorrect = selectedPractice.filter((item) => item.correct === true).length;

  return (
    <ChildGate>
      <ParentPageHeader tag="HOẠT ĐỘNG" title="Nhật ký học" seed={(child?.studentId ?? 0) + 3}
        count={progress.data ? `${allActivities.length} lượt học` : undefined} action={<RangePicker />} />
      <div className="ph-grid side">
        <div className="ph-col">
          {studentId !== null && <MonthCalendar key={studentId} studentId={studentId} selectedDay={selectedDay}
            from={from} to={to} onSelectDay={(day) => { setSelectedDay((current) => current === day ? null : day); setShown(PAGE); }} />}
          <section className="panel">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="support" />Gợi ý và trợ lý AI</span></h2></div>
            <div className="ph-stat"><span>Lượt luyện tập có dùng gợi ý</span><b>{progress.data ? `${hinted}/${practice.length}` : "…"}</b></div>
            <div className="ph-stat"><span>Lần hỏi trợ lý AI</span><b>{report.data?.aiSupportUses ?? "…"}</b></div>
            <div className="ph-stat"><span>Bài kiểm tra đã làm</span><b>{report.data?.completedAssessments ?? "…"}</b></div>
          </section>
        </div>
        <section className="panel">
          <div className="panelTitle spread">
            <h2><span className="sectionName"><Sticker name="school" />Từng ngày con học</span></h2>
            <div className="ph-tabs" role="group" aria-label="Loại hoạt động">
              {([["ALL", "Tất cả"], ["PRACTICE", "Luyện tập"], ["ASSESSMENT", "Kiểm tra"]] as const).map(([value, label]) => {
                const count = value === "ALL" ? allActivities.length : allActivities.filter((item) => item.kind === value).length;
                return <button key={value} type="button" aria-pressed={kind === value} disabled={!count}
                  onClick={() => { setKind(value); setShown(PAGE); }}>{label} · {count}</button>;
              })}
            </div>
          </div>
          {report.data && <p className="ph-activity-summary">
            {selectedDay ? <>Ngày {dayMonth(selectedDay)}: <strong>{list.length} lượt học</strong> · <strong>{selectedCorrect}/{selectedPractice.length} lượt luyện đúng</strong> · <strong>{selectedAssessments.length} bài kiểm tra</strong></>
              : <>Trong khoảng này: <strong>{report.data.studyTimeMs ? `${Math.floor(report.data.studyTimeMs / 60000)} phút học` : "chưa ghi thời gian học"}</strong> · <strong>{report.data.practiceAttempts} lượt luyện, {report.data.practiceCorrect} đúng</strong> · <strong>{report.data.completedAssessments} bài kiểm tra</strong></>}
          </p>}
          {selectedDay && <button type="button" className="link ph-clear-day" onClick={() => setSelectedDay(null)}>Bỏ lọc ngày {dayMonth(selectedDay)}</button>}
          {progress.isLoading ? <p className="muted">Đang tải…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p>
            : !list.length ? <p className="ph-empty">Chưa có hoạt động trong khoảng này.</p>
            : groups.map((group, index) => (
              <details className="ph-activity-day" key={group.day} open={index < 3}>
                <summary><strong>{dayHeading(group.day)}</strong><span>{[...new Set([...group.titles].flatMap(([, items]) => items.map((item) => item.activityId)))].length} lượt học</span></summary>
                {[...group.titles].map(([title, items]) => {
                  const practiceItems = items.filter((item) => item.kind === "PRACTICE");
                  const correct = practiceItems.filter((item) => item.correct === true).length;
                  const wrong = practiceItems.filter((item) => item.correct === false).length;
                  const assessments = items.filter((item) => item.kind === "ASSESSMENT");
                  const hints = practiceItems.reduce((sum, item) => sum + item.hintCount, 0);
                  const result = assessments.length
                    ? assessments.map((item) => item.totalCount === null ? "chưa có điểm" : `đúng ${item.correctCount}/${item.totalCount} câu`).join(" · ")
                    : `${practiceItems.length} lượt (${correct} đúng, ${wrong} chưa đúng)`;
                  const lesson = items[0].skillCodes.split(",").map((code) => code.trim()).find((code) => knownSkills.has(code));
                  const body = <><strong>{parentTitle(title)}</strong><span>{result}{hints > 0 ? ` · ${hints} gợi ý dùng` : ""}</span></>;
                  return lesson
                    ? <Link className="ph-activity-rollup linked" key={title} to={`/parent/learning/${encodeURIComponent(lesson)}`}>{body}</Link>
                    : <div className="ph-activity-rollup" key={title}>{body}</div>;
                })}
              </details>
            ))}
          {list.length > shown && (
            <div className="ph-more"><button type="button" className="link" onClick={() => setShown(shown + PAGE)}>Xem thêm</button></div>
          )}
        </section>
      </div>
    </ChildGate>
  );
}
