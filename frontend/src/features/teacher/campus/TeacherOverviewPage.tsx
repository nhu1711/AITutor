import { useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BarChart3, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import type { TeacherAssignment } from "../../../types/teacher";
import { Sticker } from "./Sticker";
import { isRecogniserError } from "./supportErrors";
import { TeacherPageHeader } from "./TeacherPageHeader";
import { useTeacherCampus } from "./TeacherClassContext";
import { StackedBar, stripSkillCode } from "./TeacherVisuals";
import teacherCat from "./assets/03-meo-vang.svg";

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Không tải được dữ liệu.");

function dueLabel(value: string | null) {
  if (!value) return { text: "Không đặt hạn", urgent: false };
  const due = new Date(value);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const days = Math.floor((due.getTime() - start.getTime()) / 86_400_000);
  if (days < 0) return { text: "Đã quá hạn", urgent: true };
  if (days === 0) return { text: "Hôm nay", urgent: true };
  if (days === 1) return { text: "Ngày mai", urgent: false };
  return { text: due.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }), urgent: false };
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.length > 1 ? parts[parts.length - 2][0] : "") + (parts[parts.length - 1]?.[0] ?? "?")).toUpperCase();
}
const TONES = ["violet", "gold", "blue", "rose", "mint"];

function Metric({ to, tone, sticker, label, value, go }: {
  to: string; tone: string; sticker: string; label: string; value: number | string; go: string;
}) {
  return (
    <Link className={`metric ${tone}`} to={to}>
      <span className="token"><Sticker name={sticker} /></span>
      <span className="left"><small>{label}</small><strong>{value}</strong></span>
      <span className="metricGo" aria-label={go}><ArrowUpRight aria-hidden="true" size={18} /></span>
    </Link>
  );
}

function AssignmentRows({ items }: { items: TeacherAssignment[] }) {
  const statuses = useQueries({
    queries: items.map((item) => ({
      queryKey: ["teacher", "assignment-status", item.id],
      queryFn: () => teacherApi.assignmentStatus(item.id),
    })),
  });
  return (
    <div className="worktable">
      <div className="workline labels"><span>Bài tập</span><span>Hạn</span><span>Đã hoàn thành</span><span>Loại</span></div>
      {items.map((item, index) => {
        const due = dueLabel(item.dueAt);
        const rows = statuses[index]?.data;
        const done = rows?.filter((row) => row.status === "COMPLETED").length;
        const total = rows?.length ?? item.studentIds.length;
        const percent = done !== undefined && total ? (done / total) * 100 : 0;
        return (
          <div className="workline entry" key={item.id}>
            <Link className="workname" to={`/teacher/assignments?assignment=${item.id}`} state={{ from: "/teacher" }}>
              <span className={`pict ${item.kind === "ASSESSMENT" ? "gold" : "violet"}`}>
                <Sticker name={item.kind === "ASSESSMENT" ? "grade" : "plus"} />
              </span>
              <span>{stripSkillCode(item.title)}</span>
            </Link>
            <div className={`duedate ${due.urgent ? "urgent" : ""}`} title={item.dueAt ?? undefined}>{due.text}</div>
            <div className="progress">
              {done === undefined ? <small>Đang tải…</small> : <><b>{done}</b> / {total}</>}
              <div><i className={percent >= 100 ? "full" : ""} style={{ width: `${percent}%` }} /></div>
            </div>
            <span className="tag">{item.kind === "ASSESSMENT" ? "Kiểm tra" : "Luyện tập"}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Teacher home (Tổng quan): the V4 dashboard filled only with real API data for the selected class. */
export function TeacherOverviewPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const enabled = Boolean(campus && !campus.pendingApproval && classId !== null);
  const selected = campus?.classes.find((item) => item.id === classId);

  const assignments = useQuery({ queryKey: ["teacher", classId, "assignments"], queryFn: () => teacherApi.assignments(classId ?? 0), enabled });
  const difficulty = useQuery({ queryKey: ["teacher", "difficulty-groups", classId], queryFn: () => teacherApi.difficultyGroups(classId ?? 0), enabled });

  const open = useMemo(() => (assignments.data ?? []).filter((item) => item.status !== "CLOSED"), [assignments.data]);
  const openStatuses = useQueries({ queries: open.map((item) => ({ queryKey: ["teacher", "assignment-status", item.id], queryFn: () => teacherApi.assignmentStatus(item.id) })) });
  const support = useMemo(() => {
    const byStudent = new Map<number, { name: string; lessonId: number; lesson: string; error: string; occurrences: number }>();
    for (const group of difficulty.data ?? []) {
      // BR-08: one wrong answer is only worth watching, so only a repeated error counts as "needs support".
      if (group.patternStatus !== "STABLE_PATTERN" || isRecogniserError(group.errorCode)) continue;
      for (const student of group.students) {
        const known = byStudent.get(student.studentId);
        if (!known || student.occurrences > known.occurrences) {
          byStudent.set(student.studentId, { name: student.fullName, lessonId: group.lessonId, lesson: group.lessonTitle, error: group.errorName, occurrences: student.occurrences });
        }
      }
    }
    return [...byStudent.entries()].map(([id, value]) => ({ id, ...value })).sort((a, b) => b.occurrences - a.occurrences);
  }, [difficulty.data]);
  const workProgress = openStatuses.reduce((totals, query) => {
    for (const row of query.data ?? []) {
      if (row.status === "COMPLETED") totals.done++;
      else if (row.status === "IN_PROGRESS") totals.working++;
      else totals.assigned++;
    }
    return totals;
  }, { done: 0, working: 0, assigned: 0 });
  const soon = open.filter((item) => item.dueAt && new Date(item.dueAt).getTime() >= Date.now() && new Date(item.dueAt).getTime() - Date.now() <= 2 * 86_400_000).length;

  if (!campus) return null;
  if (campus.pendingApproval) {
    return (
      <section className="panel tc-empty" role="alert">
        <Sticker name="clock" />
        <h2>Tài khoản giáo viên đang chờ phê duyệt</h2>
        <p className="muted">Quản trị viên cần duyệt tài khoản trước khi bạn có thể quản lý lớp học hoặc giao bài.</p>
      </section>
    );
  }
  if (campus.classesError) return <p role="alert">{errorText(campus.classesError)}</p>;
  if (campus.classesLoading) return <p className="muted">Đang tải lớp học…</p>;

  return (
    <>
      <TeacherPageHeader tag="TỔNG QUAN" title={selected ? selected.name : "Tạo lớp học đầu tiên"} seed={selected?.id ?? 0}
        count={selected ? `${selected.studentCount} học sinh` : undefined}
        action={selected ? <>
          <Link className="tv4-btn" to="/teacher/assignments"><Plus aria-hidden="true" size={19} />Giao bài</Link>
          <Link className="tv4-btn" to="/teacher/reports"><BarChart3 aria-hidden="true" size={19} />Xem tiến độ</Link>
        </> : <Link className="tv4-btn" to="/teacher/classes"><Plus aria-hidden="true" size={19} />Tạo lớp</Link>} />

      {selected && <>
        <section className="panel tc-today"><div><h2><Sticker name="clock"/>Cần làm hôm nay</h2><p><strong>{difficulty.data ? support.length : "…"}</strong> em cần hỗ trợ · <strong>{assignments.data ? soon : "…"}</strong> bài sắp hết hạn</p><Link className="link" to="/teacher/errors">Xem em cần hỗ trợ →</Link></div>{open.length && workProgress.done + workProgress.working + workProgress.assigned ? <div className="tc-today-progress"><strong>Tiến độ bài đang mở</strong><StackedBar label="Tiến độ tất cả bài đang mở" rows={[{ label: "Đã xong", value: workProgress.done, color: "#4eba8a" }, { label: "Đang làm", value: workProgress.working, color: "#f2bc4c" }, { label: "Chưa làm", value: workProgress.assigned, color: "#c4c2d0" }]}/></div> : <div className="tc-today-empty"><img src={teacherCat} alt=""/>{openStatuses.some((query) => query.error) ? "Không tải được tiến độ bài tập." : openStatuses.some((query) => query.isLoading) ? "Đang tải tiến độ…" : "Chưa có bài đang mở để xem tiến độ."}</div>}</section>
        <div className="ribbon">
          <Metric to="/teacher/students" tone="violet" sticker="kids" label="Học sinh" value={selected.studentCount} go="Danh sách lớp" />
          <Metric to="/teacher/assignments" tone="blue" sticker="tasks" label="Bài đang giao" value={assignments.data ? open.length : "…"} go="Xem bài tập" />
          <Metric to="/teacher/errors" tone="rose" sticker="support" label="Cần hỗ trợ" value={difficulty.data ? support.length : "…"} go="Xem em cần hỗ trợ" />
        </div>

        <div className="grid dashboard tc-dashboard-layout">
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="tasks" />Bài tập đang giao</span></h2>
              <Link className="btn primary" to="/teacher/assignments"><Plus aria-hidden="true" size={19} />Giao bài</Link>
            </div>
            {assignments.error ? <p role="alert">{errorText(assignments.error)}</p>
              : !assignments.data ? <p className="muted">Đang tải bài tập…</p>
              : open.length === 0 ? <p className="muted tc-pad">Lớp chưa có bài đang giao.</p>
              : <AssignmentRows items={open.slice(0, 5)} />}
            <div className="afterTable"><Link className="link" to="/teacher/assignments">Tất cả bài tập</Link></div>
          </section>
          <section className="panel">
            <div className="panelTitle spread">
              <h2><span className="sectionName"><Sticker name="leaf" />Học sinh cần hỗ trợ</span></h2>
              <Link className="link" to="/teacher/errors">Xem tất cả</Link>
            </div>
            {difficulty.error ? <p role="alert">{errorText(difficulty.error)}</p>
              : !difficulty.data ? <p className="muted">Đang tải…</p>
              : support.length === 0 ? <p className="muted tc-pad">Chưa có đủ bằng chứng lỗi cần theo dõi.</p>
              : support.slice(0, 5).map((student, index) => (
                <Link className="row" key={student.id} to={`/teacher/errors/students/${student.id}`} state={{ from: "/teacher" }}>
                  <span className={`avatar ${TONES[index % TONES.length]}`}>{initials(student.name)}</span>
                  <div className="grow"><b>{student.name}</b><small className="block">{student.lesson} · {student.error}</small></div>
                  <span className="tag late">{student.occurrences} lần sai</span>
                </Link>
              ))}
          </section>
        </div>
      </>}
    </>
  );
}
