import { useMemo, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import cat3 from "../../teacher/campus/assets/03-meo-vang.svg";
import { durationLabel, errorMessage } from "../pages/parentFormat";
import { useCatLine, useChildData } from "./ParentHomeContext";
import { RangePicker } from "./RangePicker";
import { DayBars, Donut, MasteryPill, Ring, masteryOf } from "./charts";
import { firstName } from "./dates";
import { homeScene } from "./homeScene.js";
import {
  activeDays, activityBars, bySkillPriority, dueInfo, needsAttention, practiceBreakdown, skillSummary, skillTouched, upcoming,
} from "./insights";
import { ChildGate } from "./ChildGate";

const SCENE = homeScene();

/** Tapping a cat in the banner makes it hop (decorative). */
export function hopCat(event: MouseEvent<HTMLElement>) {
  const kit = (event.target as HTMLElement).closest(".kit");
  if (!kit) return;
  kit.classList.remove("hop");
  void (kit as HTMLElement).offsetWidth;
  kit.classList.add("hop");
}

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

export function ParentOverviewPage() {
  const data = useChildData();
  const { child, progress, report, assignments, preset, from, to } = data;
  const name = child ? firstName(child.fullName) : "";
  const activities = useMemo(() => progress.data?.activities ?? [], [progress.data]);
  const bars = useMemo(() => (from && to ? activityBars(activities, from, to) : []), [activities, from, to]);
  const days = activeDays(activities);
  const outcome = practiceBreakdown(activities);
  const skills = useMemo(() => (progress.data?.skills ?? []).filter(skillTouched).sort(bySkillPriority), [progress.data]);
  const focus = skills.find(needsAttention);
  const due = upcoming(assignments.data ?? []).slice(0, 3);
  const totalDays = from && to ? Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000) + 1 : 0;
  useCatLine(child && progress.data
    ? (due[0] && dueInfo(due[0]).late ? `${due[0].title}: ${dueInfo(due[0]).text.toLowerCase()}. Nhắc ${name} giúp mình nhé!`
      : days ? `${headline(name, preset, days, totalDays)} đó!` : `Hôm nay rủ ${name} học một bài ngắn nha!`)
    : null);
  const r = report.data;

  return (
    <ChildGate>
      <section className="hero" onClick={hopCat}>
        <div dangerouslySetInnerHTML={{ __html: SCENE }} style={{ display: "contents" }} />
        <div className="lessonCopy">
          <div className="meta flex"><span>{child?.gradeName} · {child?.fullName}</span></div>
          <h2>{progress.data ? headline(name, preset, days, totalDays) : `Hành trình học của ${name}`}</h2>
          <div className="flex heroBtns"><RangePicker /></div>
        </div>
      </section>

      {report.error ? <p role="alert">{errorMessage(report.error)}</p> : (
        <div className="ribbon">
          <Metric to="/parent/activity" tone="violet" sticker="plus" label="Luyện tập đúng"
            value={r ? `${r.practiceCorrect}/${r.practiceAttempts}` : "…"} />
          <Metric to="/parent/skills" tone="gold" sticker="grade" label="Bài đánh giá"
            value={r ? (r.assessmentAccuracyPercent === null ? String(r.completedAssessments) : `${r.completedAssessments} · ${r.assessmentAccuracyPercent}%`) : "…"} />
          <Metric to="/parent/assignments" tone="blue" sticker="tasks" label="Bài được giao"
            value={r ? `${r.completedWork}/${r.assignedWork}` : "…"} />
          <Metric to="/parent/activity" tone="rose" sticker="clock" label="Thời gian học"
            value={r ? durationLabel(r.studyTimeMs).replace(/ \d+ giây$/, "") : "…"} />
        </div>
      )}

      {progress.error && <p role="alert">{errorMessage(progress.error)}</p>}
      {progress.data && <>
        <div className="ph-grid">
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="school" />Con học những ngày nào</span></h2>
              <div className="ph-legend" aria-hidden="true"><span><i style={{ background: "#4f8ef7" }} />Luyện tập</span><span><i style={{ background: "#ffc53d" }} />Đánh giá</span></div>
            </div>
            <DayBars data={bars} />
          </section>
          <section className="panel">
            <div className="panelTitle"><h2><span className="sectionName"><Sticker name="support" />Cách con làm bài</span></h2></div>
            {outcome.graded === 0 ? <p className="ph-empty">Chưa có lượt luyện tập được chấm trong khoảng này.</p> : (
              <Donut center={`${Math.round(((outcome.alone + outcome.withHint) / outcome.graded) * 100)}%`} caption="đúng"
                slices={[
                  { label: "Tự làm đúng", value: outcome.alone, color: "#2fb47c" },
                  { label: "Đúng nhờ gợi ý", value: outcome.withHint, color: "#ffc53d" },
                  { label: "Chưa đúng", value: outcome.wrong, color: "#ff7a66" },
                ]}
                footer={r ? `${r.hintUses} gợi ý${r.aiSupportUses ? `, ${r.aiSupportUses} lần hỏi trợ lý AI` : ""}` : undefined} />
            )}
          </section>
        </div>

        <div className="ph-grid">
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="leaf" />Kỹ năng</span></h2>
              <Link className="link" to="/parent/skills">Xem tất cả</Link>
            </div>
            {!skills.length ? <p className="ph-empty">Con chưa luyện kỹ năng nào trong khoảng này.</p>
              : skills.slice(0, 4).map((skill) => (
                <Link key={skill.skillCode} className="ph-skill" to={`/parent/skills?skill=${encodeURIComponent(skill.skillCode)}`}>
                  <Ring value={skill.masteryScore} color={masteryOf(skill.masteryLevel).color} />
                  <span><h4>{skill.skillName}</h4><small>{skillSummary(skill)}</small></span>
                  <MasteryPill level={skill.masteryLevel} />
                </Link>
              ))}
          </section>
          <div className="ph-col">
            <section className="panel ph-attn">
              <div className="panelTitle"><h2><span className="sectionName"><Sticker name="compare" />Cần chú ý</span></h2></div>
              {focus ? <>
                <h3>{focus.skillName}</h3>
                <div className="ph-meter" role="img" aria-label={`Mức thành thạo ${Math.round(focus.masteryScore * 100)}%`}>
                  <b style={{ width: `${Math.max(4, focus.masteryScore * 100)}%` }} />
                </div>
                <Link className="btn primary" to={`/parent/skills?skill=${encodeURIComponent(focus.skillCode)}`}>Xem lịch sử kỹ năng</Link>
              </> : <p className="ph-empty">Chưa có kỹ năng nào cần chú ý thêm.</p>}
              <img className="peek" src={cat3} alt="" />
            </section>
            <section className="panel">
              <div className="panelTitle spread">
                <h2><span className="sectionName"><Sticker name="tasks" />Sắp đến hạn</span></h2>
                <Link className="link" to="/parent/assignments">Tất cả</Link>
              </div>
              {assignments.error ? <p role="alert">{errorMessage(assignments.error)}</p>
                : !due.length ? <p className="ph-empty">Không có bài nào đang chờ con làm.</p>
                : due.map((item) => {
                  const info = dueInfo(item);
                  return (
                    <div className="ph-row" key={item.assignmentId}>
                      <div className={`ph-due${info.late ? " late" : ""}${item.dueAt ? "" : " none"}`}>{info.month}<b>{info.day}</b></div>
                      <div className="grow"><b>{item.title}</b><small>{info.text}</small></div>
                      <span className={`ph-pill end ${item.status}`}>{item.status === "IN_PROGRESS" ? "Đang làm" : "Chưa làm"}</span>
                    </div>
                  );
                })}
            </section>
          </div>
        </div>
      </>}
    </ChildGate>
  );
}
