import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calculator, Hash, Scale, Sparkles, CircleHelp, BookOpenCheck, Star } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { parentApi } from "../api/parentApi";
import { errorMessage, parentTitle } from "../pages/parentFormat";
import type { ParentSkillProgress } from "../../../types/parent";
import { ActivityItem } from "./ActivityItem";
import { ChildGate } from "./ChildGate";
import { useCatLine, useChildData } from "./ParentHomeContext";
import { RangePicker } from "./RangePicker";
import { MASTERY, MasteryLine, MasteryPill } from "./charts";
import { bySkillPriority, needsAttention, skillStatus } from "./insights";
import { dayMonth, localDayOf } from "./dates";

type Filter = "ALL" | "ATTENTION" | keyof typeof MASTERY;
const FILTERS: [Filter, string][] = [
  ["ALL", "Tất cả"], ["ATTENTION", "Cần chú ý"], ["NEARLY_MASTERED", "Gần thành thạo"],
  ["MASTERED", "Đã thành thạo"], ["NOT_STARTED", "Chưa bắt đầu"],
];
const matches = (skill: ParentSkillProgress, filter: Filter) =>
  filter === "ALL" || (filter === "ATTENTION" ? needsAttention(skill) : filter === "NOT_STARTED"
    ? skill.masteryLevel === "NOT_STARTED" && skill.practiceAttempts === 0 && skill.completedAssessments === 0
    : skill.masteryLevel === filter);

function skillTopic(name: string) {
  if (/cộng|trừ|phép tính/i.test(name)) return "Cộng và trừ";
  if (/so sánh|lớn hơn|bé hơn|bằng nhau/i.test(name)) return "So sánh";
  if (/đọc|viết/i.test(name)) return "Đọc và viết số";
  if (/đếm|số|chục|đơn vị/i.test(name)) return "Đếm và làm quen với số";
  return "Kỹ năng khác";
}

const TOPIC_ICONS = {
  "Cộng và trừ": Calculator,
  "So sánh": Scale,
  "Đọc và viết số": BookOpenCheck,
  "Đếm và làm quen với số": Hash,
  "Kỹ năng khác": Sparkles,
} as const;

function SkillGroups({ title, skills, onSelect, selectedCode }: {
  title: string; skills: ParentSkillProgress[]; onSelect: (skillCode: string) => void; selectedCode: string | null;
}) {
  const groups = new Map<string, ParentSkillProgress[]>();
  for (const skill of skills) {
    const topic = skillTopic(skill.skillName);
    groups.set(topic, [...(groups.get(topic) ?? []), skill]);
  }
  if (!skills.length) return null;
  return <section className="ph-skill-section" aria-label={title}>
    <h2>{title}</h2>
    {[...groups].map(([topic, items]) => {
      const Icon = TOPIC_ICONS[topic as keyof typeof TOPIC_ICONS] ?? CircleHelp;
      return <div className="ph-skill-topic" key={topic}>
        <h3><span><Icon size={20} aria-hidden="true" /></span>{topic}</h3>
        <div className="ph-skillgrid">{items.map((skill) => <SkillCard key={skill.skillCode} skill={skill} selected={skill.skillCode === selectedCode} onSelect={() => onSelect(skill.skillCode)} />)}</div>
      </div>;
    })}
  </section>;
}

function SkillCard({ skill, selected, onSelect }: { skill: ParentSkillProgress; selected: boolean; onSelect: () => void }) {
  const practiceOnly = skill.practiceAttempts > 0 && skill.completedAssessments === 0;
  const hasUnratedAssessment = skill.masteryLevel === "NOT_STARTED" && skill.completedAssessments > 0;
  const masteryCapped = skill.skillCode === "NUM-12" || skill.skillCode === "NUM-13";
  const stars = skill.masteryLevel === "MASTERED" ? 3 : skill.masteryLevel === "NEARLY_MASTERED" ? 2 : skill.masteryLevel === "DEVELOPING" ? 1 : 0;
  return (
    <button type="button" className="ph-scard" aria-label={`${parentTitle(skill.skillName)}. ${skillStatus(skill)}${stars ? `, ${stars} trên 3 sao` : ""}`} aria-pressed={selected} onClick={onSelect}>
      <span className="top"><h4>{parentTitle(skill.skillName)}</h4></span>
      {practiceOnly || hasUnratedAssessment ? <span className={`ph-pill ${practiceOnly ? "practice-only" : "unrated"}`}>{skillStatus(skill)}</span>
        : <MasteryPill level={skill.masteryLevel} />}
      {stars > 0 && <span className="ph-stars" role="img" aria-label={`${stars} trên 3 sao`}>
        {[1, 2, 3].map((star) => <Star key={star} size={17} fill={star <= stars ? "currentColor" : "none"} aria-hidden="true" />)}
      </span>}
      {masteryCapped && <small className="ph-skill-note">Bài kiểm tra hiện tại xác nhận tối đa mức Gần thành thạo.</small>}
      <span className="ph-skill-summary">{skill.latestAssessmentTotal !== null
        ? `Bài kiểm tra: ${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal} câu đúng`
        : skill.practiceAttempts > 0 ? `Đã luyện ${skill.practiceAttempts} lượt · chưa kiểm tra` : "Con chưa học kỹ năng này"}</span>
      {skill.practiceAttempts > 0 && <span className="ph-skill-meter" role="img" aria-label={`Đúng ${skill.practiceCorrect} trên ${skill.practiceAttempts} lượt luyện tập`}><i style={{ width: `${Math.round(skill.practiceCorrect / skill.practiceAttempts * 100)}%` }} /></span>}
    </button>
  );
}

function SkillDetail({ studentId, skill, from, to }: { studentId: number; skill: ParentSkillProgress; from: string; to: string }) {
  const [kind, setKind] = useState<"ALL" | "PRACTICE" | "ASSESSMENT">("ALL");
  const [shown, setShown] = useState(8);
  const history = useQuery({
    queryKey: ["parent", "skill-history", studentId, skill.skillCode, from, to],
    queryFn: () => parentApi.skillHistory(studentId, skill.skillCode, from, to),
  });
  const attempts = useMemo(() => {
    if (!history.data) return [];
    const all = [...history.data.assessments, ...history.data.practice]
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    return kind === "ALL" ? all : all.filter((item) => item.kind === kind);
  }, [history.data, kind]);
  const points = (history.data?.masteryHistory ?? []).slice()
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
    .map((point) => ({
      key: String(point.sessionId), level: point.masteryLevel,
      value: point.questionCount ? point.correctCount / point.questionCount : point.normalizedScore,
      label: dayMonth(localDayOf(point.completedAt)),
      title: `${new Date(point.completedAt).toLocaleDateString("vi-VN")}: ${point.correctCount}/${point.questionCount} câu`,
    }));
  const practicedWithoutAssessment = skill.practiceAttempts > 0 && skill.completedAssessments === 0;

  return (
    <section className="panel" style={{ marginTop: 20 }} aria-label={`Lịch sử ${parentTitle(skill.skillName)}`}>
      <div className="panelTitle spread">
        <h2><span className="sectionName"><Sticker name="compare" />{parentTitle(skill.skillName)}</span></h2>
        {practicedWithoutAssessment ? <span className="ph-pill practice-only">Đã luyện {skill.practiceAttempts} lượt, chưa làm bài kiểm tra</span>
          : <MasteryPill level={skill.masteryLevel} />}
      </div>
      {history.isLoading ? <p className="muted">Đang tải lịch sử…</p> : history.error ? <p role="alert">{errorMessage(history.error)}</p> : (
        <div className="ph-grid even" style={{ marginTop: 4 }}>
          <div>
            <p className="ph-note">Điểm mỗi bài đánh giá, chấm màu theo mức thành thạo lúc đó</p>
            {points.length ? <MasteryLine points={points} />
              : <p className="ph-empty">Chưa có bài đánh giá hoàn thành trong khoảng này.</p>}
          </div>
          <div>
            <div className="ph-tabs" role="group" aria-label="Loại lượt làm">
              {([["ALL", "Tất cả"], ["PRACTICE", "Luyện tập"], ["ASSESSMENT", "Đánh giá"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={kind === value}
                  disabled={(value === "ALL" ? (history.data?.practice.length ?? 0) + (history.data?.assessments.length ?? 0)
                    : value === "PRACTICE" ? (history.data?.practice.length ?? 0) : (history.data?.assessments.length ?? 0)) === 0}
                  onClick={() => { setKind(value); setShown(8); }}>{label} · {value === "ALL" ? (history.data?.practice.length ?? 0) + (history.data?.assessments.length ?? 0)
                    : value === "PRACTICE" ? (history.data?.practice.length ?? 0) : (history.data?.assessments.length ?? 0)}</button>
              ))}
            </div>
            {!attempts.length ? <p className="ph-empty">Chưa có lượt làm trong khoảng này.</p>
              : attempts.slice(0, shown).map((item) => <ActivityItem key={`${item.kind}-${item.activityId}`} activity={item} withDate />)}
            {attempts.length > shown && (
              <div className="ph-more"><button type="button" className="link" onClick={() => setShown((n) => n + 10)}>Xem thêm</button></div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export function ParentSkillsPage() {
  const { studentId, progress, from, to } = useChildData();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>("ALL");
  const skills = useMemo(() => (progress.data?.skills ?? []).slice().sort(bySkillPriority), [progress.data]);
  const visible = skills.filter((skill) => matches(skill, filter));
  const attention = visible.filter(needsAttention);
  const mastered = visible.filter((skill) => skill.masteryLevel === "MASTERED");
  const unstarted = visible.filter((skill) => skill.masteryLevel === "NOT_STARTED" && skill.practiceAttempts === 0 && skill.completedAssessments === 0);
  const moving = visible.filter((skill) => !needsAttention(skill) && skill.masteryLevel !== "MASTERED" && !unstarted.includes(skill));
  const selectedCode = params.get("skill") ?? skills.find(needsAttention)?.skillCode ?? null;
  const selected = skills.find((skill) => skill.skillCode === selectedCode);
  useCatLine(selected ? `Bấm vào lịch sử để xem ${parentTitle(selected.skillName).toLowerCase()} tiến bộ ra sao nha!` : "Bấm vào một kỹ năng để xem con tiến bộ thế nào nha!");

  return (
    <ChildGate>
      <div className="ph-toolbar">
        <div className="ph-chips" role="group" aria-label="Lọc theo mức">
          {FILTERS.map(([value, label]) => {
            const count = skills.filter((skill) => matches(skill, value)).length;
            if (value !== "ALL" && count === 0) return null;
            return <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} {count}</button>;
          })}
        </div>
        <RangePicker />
      </div>
      <p className="ph-note ph-mastery-note">Luyện tập giúp con học thêm. Mức thành thạo được xác định từ bài kiểm tra.</p>
      {progress.isLoading ? <p className="muted">Đang tải kỹ năng…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p> : <>
        {!visible.length ? <p className="ph-empty">Không có kỹ năng nào ở mức này.</p> : <>
          <SkillGroups title="Cần luyện thêm" skills={attention} selectedCode={selected?.skillCode ?? null}
            onSelect={(code) => setParams({ skill: code }, { replace: true })} />
          <SkillGroups title="Đang tiến bộ" skills={moving} selectedCode={selected?.skillCode ?? null}
            onSelect={(code) => setParams({ skill: code }, { replace: true })} />
          <SkillGroups title="Con đã giỏi" skills={mastered} selectedCode={selected?.skillCode ?? null}
            onSelect={(code) => setParams({ skill: code }, { replace: true })} />
          {!!unstarted.length && <details className="ph-unstarted">
            <summary>Còn {unstarted.length} kỹ năng con chưa học</summary>
            <SkillGroups title="Kỹ năng con chưa bắt đầu" skills={unstarted} selectedCode={selected?.skillCode ?? null}
              onSelect={(code) => setParams({ skill: code }, { replace: true })} />
          </details>}
        </>}
        {selected && studentId !== null && <SkillDetail key={selected.skillCode} studentId={studentId} skill={selected} from={from} to={to} />}
      </>}
    </ChildGate>
  );
}
