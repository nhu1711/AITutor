import { useMemo } from "react";
import { AlertTriangle, ArrowUpRight, CalendarClock, CheckCircle2, MoonStar } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import cat3 from "../../teacher/campus/assets/03-meo-vang.svg";
import { durationLabel, errorMessage, parentGradeName, parentTitle } from "../pages/parentFormat";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { Donut } from "./charts";
import { LessonCard } from "./LessonArt";
import { lessonName, learnState } from "./learning";
import { eachDay, firstName, localDayOf, weekdayShort } from "./dates";
import { activeDays, bySkillPriority, dueInfo, practiceBreakdown, skillTouched, upcoming } from "./insights";
import { ChildGate } from "./ChildGate";

function Metric({ to, tone, sticker, label, value }: { to: string; tone: string; sticker: string; label: string; value: string }) {
  return (
    <Link className={`metric ${tone}`} to={to}>
      <span className="token"><Sticker name={sticker} /></span>
      <span className="left"><small>{label}</small><strong>{value}</strong></span>
      <span className="metricGo" aria-hidden="true"><ArrowUpRight size={18} /></span>
    </Link>
  );
}

function headline(name: string, preset: string, days: number, total: number) {
  if (preset === "7") return days ? `Tuần này ${name} học ${days}/7 ngày` : `Tuần này ${name} chưa vào học`;
  if (preset === "30") return days ? `30 ngày qua ${name} học ${days} ngày` : `30 ngày qua ${name} chưa vào học`;
  return days ? `${name} học ${days}/${total} ngày` : `${name} chưa học trong khoảng này`;
}

type Attention = { key: string; tone: "late" | "skill" | "idle" | "ok"; title: string; hint: string; to: string };

export function ParentOverviewPage() {
  const data = useChildData();
  const { child, progress, report, assignments, preset, from, to } = data;
  const name = child ? firstName(child.fullName) : "";
  const activities = useMemo(() => progress.data?.activities ?? [], [progress.data]);
  const range = useMemo(() => (from && to ? eachDay(from, to) : []), [from, to]);
  const studied = useMemo(() => new Set(activities.map((item) => localDayOf(item.occurredAt))), [activities]);
  const days = activeDays(activities);
  const outcome = practiceBreakdown(activities);
  const skills = useMemo(() => (progress.data?.skills ?? []).filter(skillTouched).sort(bySkillPriority), [progress.data]);
  const focus = skills.find((skill) => learnState(skill).key === "help");
  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const due = upcoming(items).slice(0, 3);
  const overdue = items.filter((item) => item.status !== "COMPLETED" && dueInfo(item).late);
  const r = report.data;

  const attention: Attention[] = [];
  if (overdue.length) attention.push({
    key: "late", tone: "late", to: "/parent/assignments",
    title: `${overdue.length} bài đã đến hạn mà chưa xong`,
    hint: `Nhắc ${name} làm trước: ${parentTitle(overdue[0].title)}.`,
  });
  if (focus) attention.push({
    key: "skill", tone: "skill", to: `/parent/learning/${encodeURIComponent(focus.skillCode)}`,
    title: `${lessonName(focus)} cần luyện thêm`,
    hint: "Mở bài này để xem con làm thế nào và nên luyện gì.",
  });
  if (progress.data && days === 0) attention.push({
    key: "idle", tone: "idle", to: "/parent/activity",
    title: `${name} chưa học trong khoảng này`,
    hint: "Rủ con làm một bài ngắn 10 phút để lấy lại nhịp học.",
  });

  const advice = !progress.data ? "" : overdue.length ? `Có ${overdue.length} bài đã đến hạn. Nhắc ${name} làm giúp mình nhé.`
    : days === 0 ? `Hôm nay rủ ${name} học một bài ngắn nhé.`
    : focus ? `${name} đang cần luyện thêm bài ${lessonName(focus)}.`
    : `${name} đang học đều. Đừng quên khen con nhé!`;

  return (
    <ChildGate>
      <ParentPageHeader tag="TỔNG QUAN" title={child?.fullName ?? ""} seed={child?.studentId ?? 0}
        count={child ? parentGradeName(child.gradeName) : undefined} action={<RangePicker />} />

      <section className="ph-feature" aria-label="Tóm tắt việc học">
        <div className="ph-feature-copy">
          <span className="tv4-tag">{preset === "7" ? "TUẦN NÀY" : preset === "30" ? "30 NGÀY QUA" : "KHOẢNG ĐÃ CHỌN"}</span>
          <h2>{progress.data ? headline(name, preset, days, range.length) : `Đang tải việc học của ${name}…`}</h2>
          {advice && <p>{advice}</p>}
          <div className="ph-feature-actions">
            <Link className="tv4-btn" to="/parent/assignments">Xem bài được giao</Link>
            <Link className="tv4-btn ph-btn-white" to="/parent/activity">Nhật ký học</Link>
          </div>
        </div>
        <div className="ph-feature-days" aria-hidden={!range.length}>
          <strong>{days}<small>/{range.length || 7}</small></strong>
          <span>ngày con có học</span>
          <ul className={`ph-dots${range.length > 14 ? " dense" : ""}`} role="img"
            aria-label={`Ngày có học: ${range.filter((day) => studied.has(day)).length} trên ${range.length}`}>
            {range.map((day) => (
              <li key={day} className={studied.has(day) ? "on" : ""} title={day}>
                {range.length <= 14 ? weekdayShort(day) : ""}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {report.error ? <p role="alert">{errorMessage(report.error)}</p> : (
        <div className="ribbon">
          <Metric to="/parent/activity" tone="violet" sticker="plus" label="Luyện tập đúng"
            value={r ? `${r.practiceCorrect}/${r.practiceAttempts} lượt` : "…"} />
          <Metric to="/parent/learning" tone="gold" sticker="grade" label="Bài kiểm tra"
            value={r ? (r.assessmentAccuracyPercent === null ? `${r.completedAssessments} bài` : `${r.completedAssessments} bài · ${r.assessmentAccuracyPercent}%`) : "…"} />
          <Metric to="/parent/assignments" tone="blue" sticker="tasks" label="Bài được giao"
            value={assignments.data ? `${items.filter((item) => item.status === "COMPLETED").length}/${items.length} đã xong` : "…"} />
          <Metric to="/parent/activity" tone="rose" sticker="clock" label="Thời gian học"
            value={r ? durationLabel(r.studyTimeMs).replace(/ \d+ giây$/, "") : "…"} />
        </div>
      )}

      {progress.error && <p role="alert">{errorMessage(progress.error)}</p>}
      {progress.data && <>
        <div className="ph-grid even">
          <section className="panel ph-attn" aria-label="Cần chú ý">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="compare" />Cần chú ý</span></h2></div>
            {attention.length === 0 ? (
              <p className="ph-ok"><CheckCircle2 aria-hidden="true" size={22} />Chưa có gì cần lo. {name} đang theo kịp bài.</p>
            ) : attention.map((item) => (
              <Link key={item.key} className={`ph-alert ${item.tone}`} to={item.to}>
                <span className="ic">{item.tone === "idle" ? <MoonStar size={20} aria-hidden="true" /> : <AlertTriangle size={20} aria-hidden="true" />}</span>
                <span><b>{item.title}</b><small>{item.hint}</small></span>
              </Link>
            ))}
            <img className="peek" src={cat3} alt="" />
          </section>
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="tasks" />Sắp đến hạn</span></h2>
              <Link className="link" to="/parent/assignments">Tất cả</Link>
            </div>
            {assignments.error ? <p role="alert">{errorMessage(assignments.error)}</p>
              : !due.length ? <p className="ph-empty">Không có bài nào đang chờ {name} làm.</p>
              : due.map((item) => {
                const info = dueInfo(item);
                return (
                  <Link className="ph-row ph-donerow" key={item.assignmentId} to={`/parent/assignments/${item.assignmentId}`}>
                    <div className={`ph-due${info.late ? " late" : info.soon ? " soon" : ""}${item.dueAt ? "" : " none"}`}>{info.month}<b>{info.day}</b></div>
                    <div className="grow"><b>{parentTitle(item.title)}</b><small><CalendarClock aria-hidden="true" size={13} /> {info.text}</small></div>
                    <span className={`ph-pill end ${item.status}`}>{item.status === "IN_PROGRESS" ? "Đang làm" : "Chưa làm"}</span>
                  </Link>
                );
              })}
          </section>
        </div>

        <div className="ph-grid">
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="leaf" />{name} đang học</span></h2>
              <Link className="link" to="/parent/learning">Xem tất cả</Link>
            </div>
            {!skills.length ? <p className="ph-empty">{name} chưa luyện bài nào trong khoảng này.</p>
              : <div className="ph-lgrid ph-lgrid-sm">{skills.slice(0, 3).map((skill) => <LessonCard key={skill.skillCode} skill={skill} />)}</div>}
          </section>
          <section className="panel">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="support" />Con làm bài thế nào</span></h2></div>
            {outcome.graded === 0 ? <p className="ph-empty">Chưa có lượt luyện tập được chấm trong khoảng này.</p> : (
              <Donut center={`${Math.round(((outcome.alone + outcome.withHint) / outcome.graded) * 100)}%`} caption="đúng"
                slices={[
                  { label: "Tự làm đúng", value: outcome.alone, color: "#00b86b" },
                  { label: "Đúng nhờ gợi ý", value: outcome.withHint, color: "#ffd000" },
                  { label: "Chưa đúng", value: outcome.wrong, color: "#ff6b6b" },
                ]}
                footer={r ? `${r.hintUses} gợi ý${r.aiSupportUses ? `, ${r.aiSupportUses} lần hỏi trợ lý AI` : ""}` : undefined} />
            )}
          </section>
        </div>
      </>}
    </ChildGate>
  );
}
