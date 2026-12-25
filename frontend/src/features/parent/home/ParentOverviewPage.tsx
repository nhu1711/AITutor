import { useMemo } from "react";
import { AlarmClock, ArrowUpRight, BookOpen, CalendarClock, ChevronRight, MoonStar, PartyPopper, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import cat3 from "../../teacher/campus/assets/03-meo-vang.svg";
import { durationLabel, errorMessage, parentGradeName, parentTitle } from "../pages/parentFormat";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { Donut } from "./charts";
import { LessonCard } from "./LessonArt";
import { artSlots, lessonName, learnState } from "./learning";
import { eachDay, firstName, localDayOf, weekdayShort } from "./dates";
import { activeDays, bySkillPriority, dueInfo, skillTouched, upcoming } from "./insights";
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

type Attention = { key: string; tone: "late" | "skill" | "idle"; label: string; title: string; hint: string; to: string };
const ATTENTION_ICON: Record<Attention["tone"], LucideIcon> = { late: AlarmClock, skill: BookOpen, idle: MoonStar };

export function ParentOverviewPage() {
  const data = useChildData();
  const { child, progress, report, assignments, preset, from, to } = data;
  const name = child ? firstName(child.fullName) : "";
  const activities = useMemo(() => progress.data?.activities ?? [], [progress.data]);
  const range = useMemo(() => (from && to ? eachDay(from, to) : []), [from, to]);
  const studied = useMemo(() => new Set(activities.map((item) => localDayOf(item.occurredAt))), [activities]);
  const days = activeDays(activities);
  const allSkills = useMemo(() => progress.data?.skills ?? [], [progress.data]);
  const slots = useMemo(() => artSlots(allSkills), [allSkills]);
  const skills = useMemo(() => allSkills.filter(skillTouched).sort(bySkillPriority), [allSkills]);
  // Results are the child's work on each lesson so far (not only the chosen days), so this card is never empty for a child who has learned.
  const results = useMemo(() => {
    const practice = allSkills.reduce((sum, skill) => sum + skill.practiceAttempts, 0);
    const correct = allSkills.reduce((sum, skill) => sum + skill.practiceCorrect, 0);
    const tests = allSkills.filter((skill) => skill.latestAssessmentTotal !== null)
      .sort((a, b) => (b.latestAssessmentAt ?? "").localeCompare(a.latestAssessmentAt ?? "")).slice(0, 3);
    return { practice, correct, tests, hints: allSkills.reduce((sum, skill) => sum + skill.hintUses, 0), ai: allSkills.reduce((sum, skill) => sum + skill.aiSupportUses, 0) };
  }, [allSkills]);
  const focus = skills.find((skill) => learnState(skill).key === "help");
  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const due = upcoming(items).slice(0, 3);
  const overdue = items.filter((item) => item.status !== "COMPLETED" && dueInfo(item).late);
  const r = report.data;

  const attention: Attention[] = [];
  if (overdue.length) attention.push({
    key: "late", tone: "late", to: "/parent/assignments", label: "Quá hạn",
    title: `${overdue.length} bài đã đến hạn mà chưa xong`,
    hint: `Nhắc ${name} làm trước: ${parentTitle(overdue[0].title)}.`,
  });
  if (focus) attention.push({
    key: "skill", tone: "skill", to: `/parent/learning/${encodeURIComponent(focus.skillCode)}`, label: "Cần luyện thêm",
    title: `${lessonName(focus)} cần luyện thêm`,
    hint: "Mở bài này để xem con làm thế nào và nên luyện gì.",
  });
  if (progress.data && days === 0) attention.push({
    key: "idle", tone: "idle", to: "/parent/activity", label: "Nhắc nhẹ",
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
            <div className="panelTitle spread"><h2><span className="sectionName"><Sticker name="compare" />Cần chú ý</span></h2>
              {attention.length > 0 && <span className="tv4-count">{attention.length}</span>}</div>
            {attention.length === 0 ? (
              <p className="ph-allgood"><img src={cat3} alt="" /><span><PartyPopper aria-hidden="true" size={20} /><b>Chưa có gì cần lo</b>
                <small>{name} đang theo kịp bài. Nhớ khen con nhé!</small></span></p>
            ) : <div className="ph-alerts">{attention.map((item) => {
              const Icon = ATTENTION_ICON[item.tone];
              return (
                <Link key={item.key} className={`ph-alert ${item.tone}`} to={item.to}>
                  <span className="ic"><Icon size={22} aria-hidden="true" /></span>
                  <span className="txt"><em>{item.label}</em><b>{item.title}</b><small>{item.hint}</small></span>
                  <span className="go" aria-hidden="true"><ChevronRight size={18} /></span>
                </Link>
              );
            })}</div>}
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
            {!skills.length ? <p className="ph-empty">{name} chưa học bài nào.</p>
              : <div className="ph-lgrid ph-lgrid-sm">{skills.slice(0, 3).map((skill) => <LessonCard key={skill.skillCode} skill={skill} slots={slots} />)}</div>}
          </section>
          <section className="panel ph-results">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="support" />Con làm bài thế nào</span></h2></div>
            {results.practice === 0 && results.tests.length === 0 ? <p className="ph-empty">{name} chưa làm bài luyện tập hay bài kiểm tra nào.</p> : <>
              {results.practice > 0 && (
                <Donut center={`${Math.round((results.correct / results.practice) * 100)}%`} caption="luyện đúng"
                  slices={[
                    { label: "Luyện tập đúng", value: results.correct, color: "#00b86b" },
                    { label: "Chưa đúng", value: results.practice - results.correct, color: "#ff6b6b" },
                  ]}
                  footer={results.hints || results.ai ? `${results.hints} lần dùng gợi ý${results.ai ? `, ${results.ai} lần hỏi trợ lý AI` : ""}` : undefined} />
              )}
              {results.tests.length > 0 && <>
                <h3 className="ph-results-sub">Bài kiểm tra gần đây</h3>
                <ul className="ph-results-tests">{results.tests.map((skill) => (
                  <li key={skill.skillCode}><Link to={`/parent/learning/${encodeURIComponent(skill.skillCode)}`}>
                    <span>{lessonName(skill)}</span><b>{skill.latestAssessmentCorrect}/{skill.latestAssessmentTotal} câu đúng</b></Link></li>
                ))}</ul>
              </>}
              <p className="ph-note">Tính từ lúc {name} bắt đầu học đến nay.</p>
            </>}
          </section>
        </div>
      </>}
    </ChildGate>
  );
}
