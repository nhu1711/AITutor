import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, Search } from "lucide-react";
import { Link } from "react-router-dom";
import type { TeacherDifficultyGroup, TeacherEvidenceGroup } from "../../../types/teacher";
import { BarList, Paginator, stripSkillCode } from "../campus/TeacherVisuals";
import { Sticker } from "../campus/Sticker";
import { teacherApi } from "../api/teacherApi";
import "./errorExplorer.css";

function recent(value: string | null) {
  if (!value) return "Chưa rõ";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000);
  if (days <= 0) return "hôm nay";
  if (days === 1) return "hôm qua";
  return `${days} ngày trước`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.length > 1 ? parts.at(-2)?.[0] : "") + (parts.at(-1)?.[0] ?? "?")).toLocaleUpperCase("vi-VN");
}

function EvidenceOccurrences({ classroomId, skillCode, errorCode, studentId, attemptCount, lastObservedAt }: {
  classroomId: number; skillCode: string; errorCode: string; studentId: number; attemptCount: number; lastObservedAt: string | null;
}) {
  const [open, setOpen] = useState(false);
  const occurrences = useQuery({
    queryKey: ["teacher", "evidence-occurrences", classroomId, skillCode, errorCode, studentId],
    queryFn: () => teacherApi.evidenceOccurrences(classroomId, skillCode, errorCode, studentId),
    enabled: open,
  });

  return <details className="tc-error-occurrences" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary><span>{attemptCount} lượt ghi nhận</span><small>Gần nhất {recent(lastObservedAt)}</small><b>{open ? "Ẩn bằng chứng" : "Xem bằng chứng"}</b></summary>
    {open && (occurrences.isLoading ? <p role="status">Đang tải các lần ghi nhận…</p>
      : occurrences.error ? <p role="alert">Không tải được chi tiết. Hãy thử đóng rồi mở lại.</p>
      : !occurrences.data?.length ? <p>Chưa có lượt làm chi tiết cho lỗi này.</p>
      : <ol aria-label="Các lần ghi nhận lỗi">{occurrences.data.map((item) => <li key={item.evidenceId}>
        <strong>{item.exerciseTitle}</strong>
        <span>Lượt {item.attemptNumber} · {item.context === "PRACTICE" ? "Luyện tập" : "Đánh giá"} · {new Date(item.observedAt).toLocaleString("vi-VN")}</span>
        {item.description && <p>{item.description}</p>}
      </li>)}</ol>)}
  </details>;
}

export function ErrorExplorer({ classroomId, groups, difficulty, skills, loading, error }: {
  classroomId: number | null;
  groups: TeacherEvidenceGroup[]; difficulty: TeacherDifficultyGroup[]; skills: Map<string, string>; loading: boolean; error?: string;
}) {
  const [skill, setSkill] = useState("");
  const [view, setView] = useState<"errors" | "students">("errors");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"count" | "recent">("count");
  const [shown, setShown] = useState(10);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const filtered = groups.filter((group) => !skill || group.skillCode === skill);
  const studentRows = useMemo(() => {
    const map = new Map<number, { id: number; name: string; errors: Set<string>; top: string; topCount: number; last: string | null }>();
    for (const group of filtered) for (const student of group.students) {
      const row = map.get(student.studentId) ?? { id: student.studentId, name: student.fullName, errors: new Set<string>(), top: "", topCount: 0, last: null };
      row.errors.add(group.errorCode);
      if (student.occurrences > row.topCount) { row.top = group.errorName; row.topCount = student.occurrences; }
      if (student.lastObservedAt && (!row.last || student.lastObservedAt > row.last)) row.last = student.lastObservedAt;
      map.set(student.studentId, row);
    }
    return [...map.values()];
  }, [filtered]);
  const visibleStudents = studentRows.filter((row) => row.name.toLocaleLowerCase("vi-VN").includes(search.toLocaleLowerCase("vi-VN")))
    .sort((a, b) => sort === "recent" ? (b.last ?? "").localeCompare(a.last ?? "") : b.errors.size - a.errors.size || b.topCount - a.topCount);
  const top = [...filtered].sort((a, b) => b.affectedStudents - a.affectedStudents).slice(0, 5);
  const popular = top[0];
  const stableCount = filtered.filter((group) => difficulty.some((item) => item.errorCode === group.errorCode && item.patternStatus === "STABLE_PATTERN")).length;
  return <section className="card teacher-panel tc-error-explorer">
    <div className="tc-error-metrics"><div><span>👥</span><strong>{studentRows.length}</strong><small>Bạn cần hỗ trợ</small></div><div><span>🔁</span><strong>{stableCount}</strong><small>Loại lỗi lặp lại</small></div><div><span>✏️</span><strong>{popular?.errorName ?? "—"}</strong><small>Lỗi phổ biến nhất</small></div></div>
    {top.length > 0 && <div className="tc-error-top"><h2>Top 5 lỗi</h2><BarList label="Số học sinh mắc từng lỗi" rows={top.map((group) => ({ label: group.errorName, value: group.affectedStudents, color: "#e78d60" }))}/></div>}
    <div className="tc-error-heading"><h2><Sticker name="compare"/>Lỗi cần chú ý</h2><span className="tc-error-help" tabIndex={0} title="Lặp lại = cùng một lỗi xuất hiện ở ít nhất 2 lần làm khác nhau. Hệ thống chỉ gợi ý, không tự giao bài."><Info aria-hidden="true" size={17}/><span className="tc-sr-only">Lặp lại là cùng một lỗi xuất hiện ở ít nhất 2 lần làm khác nhau. Hệ thống chỉ gợi ý, không tự giao bài.</span></span></div>
    <div className="tc-error-toolbar"><div className="tc-error-switch" role="group" aria-label="Cách xem lỗi"><button type="button" aria-pressed={view === "errors"} onClick={() => setView("errors")}>Theo lỗi</button><button type="button" aria-pressed={view === "students"} onClick={() => setView("students")}>Theo học sinh</button></div><select aria-label="Lọc nhóm lỗi theo kỹ năng" value={skill} onChange={(event) => { setSkill(event.target.value); setShown(10); }}><option value="">Tất cả kỹ năng</option>{[...skills].map(([code, name]) => <option key={code} value={code}>{stripSkillCode(name)}{groups.some((group) => group.skillCode === code) ? "" : " (chưa có dữ liệu)"}</option>)}</select></div>
    {error && <p role="alert">{error}</p>}
    {loading ? <p>Đang tải lỗi…</p> : !filtered.length ? <p className="teacher-empty">Chưa có lỗi ghi nhận cho kỹ năng này.</p> : view === "errors" ? <div className="tc-error-cards">{filtered.map((group) => {
      const key = `${group.skillCode}-${group.errorCode}`;
      const showAll = expanded.has(key);
      const stable = difficulty.some((item) => item.errorCode === group.errorCode && item.patternStatus === "STABLE_PATTERN");
      const lesson = difficulty.find((item) => item.errorCode === group.errorCode)?.lessonTitle;
      return <article className="tc-error-card" key={key}><div className="tc-error-card-title"><strong>{group.errorName}</strong><span className={stable ? "is-stable" : ""}>{stable ? "Lặp lại" : "Cần theo dõi"}</span></div><div className="tc-error-card-meta"><span>{stripSkillCode(lesson ?? skills.get(group.skillCode) ?? "Bài học")}</span><span>👥 {group.affectedStudents} học sinh</span><span>✏️ {group.occurrences} lượt ghi nhận</span></div><div className="tc-error-chips">{group.students.slice(0, showAll ? undefined : 8).map((student) => <div className="tc-error-student" key={student.studentId}><strong><i>{initials(student.fullName)}</i>{student.fullName}</strong>{classroomId !== null ? <EvidenceOccurrences classroomId={classroomId} skillCode={group.skillCode} errorCode={group.errorCode} studentId={student.studentId} attemptCount={student.attemptCount} lastObservedAt={student.lastObservedAt} /> : <span>{student.attemptCount} lượt · gần nhất {recent(student.lastObservedAt)}</span>}</div>)}{group.students.length > 8 && <button type="button" onClick={() => setExpanded((old) => { const next = new Set(old); if (next.has(key)) next.delete(key); else next.add(key); return next; })}>{showAll ? "Thu gọn" : `+${group.students.length - 8} · Xem thêm`}</button>}</div><Link className="tc-error-create" to={`/teacher/recommendations?skill=${encodeURIComponent(group.skillCode)}`}>Xem đề xuất ôn tập →</Link></article>;
    })}</div> : <div className="tc-error-student-view"><div className="tc-error-student-controls"><label><Search aria-hidden="true" size={16}/><input type="search" aria-label="Tìm học sinh" placeholder="Tìm học sinh…" value={search} onChange={(event) => { setSearch(event.target.value); setShown(10); }}/></label><select aria-label="Sắp xếp học sinh" value={sort} onChange={(event) => setSort(event.target.value as "count" | "recent")}><option value="count">Nhiều lỗi nhất</option><option value="recent">Gần nhất</option></select></div><div className="tc-error-table-scroll"><table><thead><tr><th>Học sinh</th><th>Số lỗi lặp lại</th><th>Lỗi hay gặp nhất</th><th>Gần nhất</th></tr></thead><tbody>{visibleStudents.slice(0, shown).map((row) => <tr key={row.id}><th scope="row">{row.name}</th><td>{row.errors.size}</td><td>{row.top}</td><td title={row.last ?? undefined}>{recent(row.last)}</td></tr>)}</tbody></table></div><Paginator shown={shown} total={visibleStudents.length} onMore={() => setShown((value) => value + 10)}/></div>}
  </section>;
}
