import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { dayMonth } from "../campus/dates";
import { groupByTopic, isAssessed, LEVEL_LABEL, summarize, type SkillRow } from "../campus/skillMastery";
import { stripSkillCode } from "../campus/TeacherVisuals";

type Filter = "learned" | "wrong" | "all";

const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);

function SkillItem({ row, studentId, from }: { row: SkillRow; studentId: number; from: string }) {
  const supportLink = `/teacher/errors/students/${studentId}?lesson=${row.wrong[0]?.lessonId ?? ""}`;
  return <li className={`tv4-pf-skill is-${row.level}`}>
    <div className="tv4-pf-main">
      <Link className="tv4-pf-name" to={`/teacher/students/${studentId}/learning?skill=${encodeURIComponent(row.skillCode)}`} state={{ from }}>{stripSkillCode(row.name)}</Link>
      <span className="tv4-pf-practice">{row.practiceAttempts ? `Luyện tập ${row.practiceAttempts} lượt · đúng ${percent(row.practiceCorrect, row.practiceAttempts)}%` : "Chưa luyện tập"}</span>
    </div>
    <div className="tv4-pf-last">{row.latest
      ? <><span className="tv4-pf-meter" aria-hidden="true"><i style={{ width: `${percent(row.latest.correct, row.latest.total)}%` }} /></span>
        <b>{row.latest.correct}/{row.latest.total}</b><small>kiểm tra gần nhất{row.latest.at ? ` · ${dayMonth(row.latest.at)}` : ""}</small></>
      : <small>Chưa có bài kiểm tra</small>}</div>
    <span className={`tv4-mastery tv4-mastery--${row.level}`}>{LEVEL_LABEL[row.level]}</span>
    <div className="tv4-pf-wrong">{row.wrong.length > 0
      ? <Link className="tv4-wrong" to={supportLink} state={{ from }}>⚠ {row.wrong.length} câu đang sai</Link>
      : isAssessed(row.level) && row.level !== "mastered" ? <span className="tv4-done">Không còn câu sai</span> : null}</div>
  </li>;
}

/** The student's skills by topic: mastery (latest assessment) next to the questions that are wrong right now. */
export function StudentSkillOverview({ rows, studentId, from }: { rows: SkillRow[]; studentId: number; from: string }) {
  const stats = useMemo(() => summarize(rows), [rows]);
  const [filter, setFilter] = useState<Filter>(stats.touched > 0 ? "learned" : "all");
  const shown = useMemo(() => rows.filter((row) => filter === "all" || (filter === "learned" ? row.level !== "new" : row.wrong.length > 0)), [rows, filter]);
  const topics = useMemo(() => groupByTopic(shown), [shown]);

  return <>
    <section className="tv4-pf-stats" aria-label="Tóm tắt">
      <div className="tv4-pf-stat"><b>{stats.mastered}<small>/{stats.assessed}</small></b><span>kỹ năng đã thành thạo</span><em>Đã kiểm tra {stats.assessed}/{stats.total} kỹ năng</em></div>
      <div className="tv4-pf-stat"><b>{stats.needReview}</b><span>kỹ năng cần ôn thêm</span><em>Gần thành thạo hoặc đang phát triển</em></div>
      <div className={`tv4-pf-stat ${stats.wrongQuestions ? "is-alert" : "is-ok"}`}><b>{stats.wrongQuestions}</b><span>câu đang sai</span>
        <em>{stats.wrongQuestions ? `ở ${stats.wrongLessons} bài` : "Không còn câu nào sai"}</em></div>
      <div className="tv4-pf-stat"><b>{stats.practicePercent === null ? "–" : `${stats.practicePercent}%`}</b><span>luyện tập làm đúng</span><em>{stats.practiceCorrect}/{stats.practiceAttempts} lượt</em></div>
    </section>

    <section className="tv4-panel" aria-label="Mức thành thạo theo kỹ năng">
      <div className="tv4-panel-head"><h2>Mức thành thạo theo kỹ năng</h2></div>
      <p className="tv4-pf-how">Mức thành thạo tính từ <b>bài kiểm tra gần nhất</b> của từng kỹ năng; luyện tập không làm đổi mức này.
        {" "}<b>Câu đang sai</b> tính từ lần làm gần nhất của từng câu, cả luyện tập lẫn kiểm tra.</p>
      <div className="tv4-filter" role="group" aria-label="Lọc kỹ năng">
        <button type="button" aria-pressed={filter === "learned"} onClick={() => setFilter("learned")}>Đã học<b>{stats.touched}</b></button>
        <button type="button" aria-pressed={filter === "wrong"} onClick={() => setFilter("wrong")}>Có câu đang sai<b>{stats.skillsWithWrong}</b></button>
        <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Tất cả<b>{stats.total}</b></button>
      </div>
      {topics.length === 0
        ? <p className="tv4-panel-empty">{filter === "wrong" ? "Em không còn câu nào đang sai." : "Chưa có kỹ năng nào để hiển thị."}</p>
        : topics.map((group) => <section className="tv4-pf-topic" key={group.topic} aria-label={group.topic}>
          <h3>{group.topic}<span>{group.rows.filter((row) => row.level === "mastered").length}/{group.rows.length} thành thạo</span></h3>
          <ul>{group.rows.map((row) => <SkillItem key={row.skillCode} row={row} studentId={studentId} from={from} />)}</ul>
        </section>)}
    </section>
  </>;
}
