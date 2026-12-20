import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { parentApi } from "../api/parentApi";
import { errorMessage } from "../pages/parentFormat";
import type { ParentSkillProgress } from "../../../types/parent";
import { ActivityItem } from "./ActivityItem";
import { ChildGate } from "./ChildGate";
import { useCatLine, useChildData } from "./ParentHomeContext";
import { RangePicker } from "./RangePicker";
import { MASTERY, MasteryLine, MasteryPill, Ring, masteryOf } from "./charts";
import { bySkillPriority, needsAttention } from "./insights";
import { dayMonth, localDayOf } from "./dates";

type Filter = "ALL" | "ATTENTION" | keyof typeof MASTERY;
const FILTERS: [Filter, string][] = [
  ["ALL", "Tất cả"], ["ATTENTION", "Cần chú ý"], ["NEARLY_MASTERED", "Gần thành thạo"],
  ["MASTERED", "Đã thành thạo"], ["NOT_STARTED", "Chưa bắt đầu"],
];
const matches = (skill: ParentSkillProgress, filter: Filter) =>
  filter === "ALL" || (filter === "ATTENTION" ? needsAttention(skill) : skill.masteryLevel === filter);

function SkillCard({ skill, selected, onSelect }: { skill: ParentSkillProgress; selected: boolean; onSelect: () => void }) {
  const level = masteryOf(skill.masteryLevel);
  return (
    <button type="button" className="ph-scard" aria-pressed={selected} onClick={onSelect}>
      <span className="top">
        <Ring value={skill.masteryScore} color={level.color}
          label={skill.masteryLevel === "NOT_STARTED" ? undefined : String(Math.round(skill.masteryScore * 100))} />
        <h4>{skill.skillName}</h4>
      </span>
      <MasteryPill level={skill.masteryLevel} />
      <span className="ph-nums">
        <span><b>{skill.practiceCorrect}/{skill.practiceAttempts}</b>luyện tập</span>
        <span><b>{skill.latestAssessmentTotal === null ? "–" : `${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal}`}</b>đánh giá</span>
        <span><b>{skill.hintUses}</b>gợi ý</span>
      </span>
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

  return (
    <section className="panel" style={{ marginTop: 20 }} aria-label={`Lịch sử ${skill.skillName}`}>
      <div className="panelTitle spread">
        <h2><span className="sectionName"><Sticker name="compare" />{skill.skillName}</span></h2>
        <MasteryPill level={skill.masteryLevel} />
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
                <button key={value} type="button" aria-pressed={kind === value} onClick={() => { setKind(value); setShown(8); }}>{label}</button>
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
  const selectedCode = params.get("skill") ?? skills.find(needsAttention)?.skillCode ?? null;
  const selected = skills.find((skill) => skill.skillCode === selectedCode);
  useCatLine(selected ? `Bấm "Đánh giá" để xem ${selected.skillName.toLowerCase()} tiến bộ ra sao nha!` : "Bấm vào một kỹ năng để xem con tiến bộ thế nào nha!");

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
      {progress.isLoading ? <p className="muted">Đang tải kỹ năng…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p> : <>
        {!visible.length ? <p className="ph-empty">Không có kỹ năng nào ở mức này.</p> : (
          <div className="ph-skillgrid">
            {visible.map((skill) => (
              <SkillCard key={skill.skillCode} skill={skill} selected={skill.skillCode === selected?.skillCode}
                onSelect={() => setParams({ skill: skill.skillCode }, { replace: true })} />
            ))}
          </div>
        )}
        {selected && studentId !== null && <SkillDetail key={selected.skillCode} studentId={studentId} skill={selected} from={from} to={to} />}
      </>}
    </ChildGate>
  );
}
