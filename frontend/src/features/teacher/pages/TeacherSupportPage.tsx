import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { TeacherRecommendation } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { groupByLesson, groupByStudent, type LessonErrors, type StudentErrors } from "../campus/currentErrors";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { errorText, ReviewBar, useRecommendationReview, useSuggestionRefresh } from "./SupportReview";
import "./teacherSupport.css";

const SHOWN_QUESTIONS = 3;

/**
 * "Sắp xếp các số (3) · Điền số còn thiếu" — the wrong questions of one student at a glance. Many questions share the
 * same title, so identical titles are counted instead of repeated.
 */
function questionList(titles: string[]) {
  const counts = new Map<string, number>();
  for (const title of titles) counts.set(title, (counts.get(title) ?? 0) + 1);
  const entries = [...counts].sort((a, b) => b[1] - a[1]);
  const shown = entries.slice(0, SHOWN_QUESTIONS).map(([title, count]) => (count > 1 ? `${title} (${count})` : title)).join(" · ");
  return entries.length > SHOWN_QUESTIONS ? `${shown} · +${entries.length - SHOWN_QUESTIONS}` : shown;
}

function LessonGrid({ lessons, classSize, onOpen }: { lessons: LessonErrors[]; classSize: number | undefined; onOpen: (id: number) => void }) {
  return <div className="tv4-support-grid">{lessons.map((card) => {
    const share = classSize ? Math.min(100, Math.round(card.students.length / classSize * 100)) : null;
    const top = card.questions[0];
    return <article className="tv4-support-card" key={card.lessonId}>
      <div className="tv4-support-top"><TeacherCat seed={card.lessonId} /><span className="tv4-need">⚠ {card.students.length} em cần giúp</span></div>
      <h2>{stripSkillCode(card.title)}</h2>
      <div className="tv4-faces" aria-hidden="true">{card.students.slice(0, 5).map((student) => <TeacherCat key={student.id} seed={student.id} className="tv4-face" />)}{card.students.length > 5 && <i>+{card.students.length - 5}</i>}</div>
      {share !== null && <div className="tv4-share" title={`${card.students.length}/${classSize} em trong lớp`}><span><i style={{ width: `${share}%` }} /></span><b>{share}% lớp</b></div>}
      <p className="tv4-kind"><b>{card.wrongCount} câu đang sai</b></p>
      {top && <p className="tv4-kind tv4-kind--sub">Nhiều em sai nhất: <b>{top.title}</b>{top.studentIds.size > 1 ? ` (${top.studentIds.size} em)` : ""}</p>}
      <button type="button" className="tv4-btn" onClick={() => onOpen(card.lessonId)}>Xem nhóm →</button>
    </article>;
  })}</div>;
}

function StudentGrid({ students, pendingByStudent, deliveredStudents, from }: {
  students: StudentErrors[]; pendingByStudent: Map<number, number>; deliveredStudents: Set<number>; from: string;
}) {
  return <div className="tv4-support-grid">{students.map((student) => {
    const pending = pendingByStudent.get(student.id) ?? 0;
    return <Link key={student.id} to={`/teacher/errors/students/${student.id}`} state={{ from }} className="tv4-support-card tv4-student-card">
      <span className="tv4-support-top"><TeacherCat seed={student.id} /><span className="tv4-need">{student.lessons.length} bài cần ôn</span></span>
      <h2>{student.name}</h2>
      <p className="tv4-kind">Sai nhiều ở: <b>{stripSkillCode(student.lessons[0].title)}</b></p>
      <span className="tv4-sc-meta"><span className="tv4-wrong">{student.wrongCount} câu đang sai</span>
        {pending > 0 ? <span className="tv4-done">{pending} đề xuất ôn tập</span>
          : deliveredStudents.has(student.id) && <span className="tv4-done">Đã giao ôn tập</span>}</span>
      <span className="tv4-btn">Xem em này →</span>
    </Link>;
  })}</div>;
}

function LessonGroup({ card, recommendations, classId, onBack, notify }: {
  card: LessonErrors; recommendations: TeacherRecommendation[]; classId: number; onBack: () => void; notify: (text: string) => void;
}) {
  const location = useLocation();
  const { pendingByStudent, deliveredByStudent } = useMemo(() => {
    const pending = new Map<number, TeacherRecommendation>();
    const delivered = new Map<number, TeacherRecommendation>();
    for (const item of recommendations) {
      if (!card.skillCodes.has(item.skillCode)) continue;
      if (item.status === "PENDING") { if (!pending.has(item.studentId)) pending.set(item.studentId, item); }
      else if ((item.status === "ACCEPTED" || item.status === "MODIFIED") && item.id > (delivered.get(item.studentId)?.id ?? 0)) delivered.set(item.studentId, item);
    }
    return { pendingByStudent: pending, deliveredByStudent: delivered };
  }, [recommendations, card.skillCodes]);
  const [picked, setPicked] = useState<Set<number>>(() => new Set(pendingByStudent.keys()));
  const allPicked = pendingByStudent.size > 0 && [...pendingByStudent.keys()].every((id) => picked.has(id));
  const { submit, busy, dialog } = useRecommendationReview(classId, recommendations, notify);
  const chosen = card.students.filter((student) => picked.has(student.id) && pendingByStudent.has(student.id)).map((student) => pendingByStudent.get(student.id)!);

  return <section className="tv4-group">
    <div className="tv4-group-head"><button type="button" className="tv4-back" onClick={onBack}><ChevronLeft aria-hidden="true" size={18} />Tất cả bài học</button>
      <h2>{stripSkillCode(card.title)}</h2></div>
    {pendingByStudent.size > 1 && <label className="tv4-selectall">
      <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(pendingByStudent.keys()))} />
      Chọn cả {pendingByStudent.size} em đã có đề xuất
    </label>}
    <ul className="tv4-students">{card.students.map((student) => {
      const rec = pendingByStudent.get(student.id);
      const delivered = deliveredByStudent.get(student.id);
      return <li key={student.id} className="tv4-student">
        <div className="tv4-student-row">
          <input type="checkbox" aria-label={`Chọn ${student.name}`} disabled={!rec} checked={picked.has(student.id) && Boolean(rec)}
            onChange={() => setPicked((old) => { const next = new Set(old); if (next.has(student.id)) next.delete(student.id); else next.add(student.id); return next; })} />
          <Link to={`/teacher/errors/students/${student.id}`} state={{ from: `${location.pathname}${location.search}` }} className="tv4-student-link">
            <TeacherCat seed={student.id} className="tv4-cat" />
            <span className="tv4-student-name">{student.name}</span>
          </Link>
          <span className="tv4-wrong" title="Số câu lần làm gần nhất còn sai">{student.questions.length} câu đang sai</span>
          {rec ? <span className="tv4-rec">{rec.suggestedExerciseTitle}</span>
            : delivered ? <span className="tv4-done">Đã giao ôn tập</span>
              : <span className="tv4-rec">Chưa có đề xuất</span>}
        </div>
        <p className="tv4-student-questions">Câu sai: {questionList(student.questions.map((item) => item.exerciseTitle))}</p>
      </li>;
    })}</ul>
    <ReviewBar chosen={chosen} busy={busy} onSubmit={submit}
      emptyText={pendingByStudent.size ? "Chọn em để giao ôn tập"
        : deliveredByStudent.size ? "Đã giao ôn tập cho nhóm này."
          : "Chưa có đề xuất cho nhóm này. Bấm Cập nhật ở đầu trang."} />
    {dialog}
  </section>;
}

/** Hỗ trợ học sinh: lesson cards of the class → the group of students → (one student's own page) / one-click review assignment. */
export function TeacherSupportPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const enabled = Boolean(campus && !campus.pendingApproval && classId !== null);
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState("");
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const refresh = useSuggestionRefresh(classId, enabled, setNotice);
  const lessons = useMemo(() => groupByLesson(errors.data ?? []), [errors.data]);
  const students = useMemo(() => groupByStudent(errors.data ?? []), [errors.data]);
  const pendingByStudent = useMemo(() => {
    const counts = new Map<number, number>();
    for (const item of recommendations.data ?? []) if (item.status === "PENDING") counts.set(item.studentId, (counts.get(item.studentId) ?? 0) + 1);
    return counts;
  }, [recommendations.data]);
  const deliveredStudents = useMemo(() => new Set((recommendations.data ?? [])
    .filter((item) => item.status === "ACCEPTED" || item.status === "MODIFIED").map((item) => item.studentId)), [recommendations.data]);
  const location = useLocation();
  const view = params.get("view") === "students" ? "students" : "lessons";
  const openId = Number(params.get("lesson")) || null;
  const open = lessons.find((card) => card.lessonId === openId);

  if (!campus) return null;
  if (campus.pendingApproval) return <section className="card teacher-panel tc-empty" role="alert"><h2>Tài khoản giáo viên đang chờ phê duyệt</h2></section>;
  if (classId === null) return <section className="card teacher-panel tc-empty"><h2>Bạn chưa có lớp học nào</h2><Link className="tv4-btn" to="/teacher/classes">Tạo lớp</Link></section>;

  return <div className="tv4-support">
    <TeacherPageHeader tag="HỖ TRỢ HỌC SINH" title="Em nào cần giúp?" seed={5} count={errors.data ? `${students.length} em · ${lessons.length} bài` : undefined}
      action={<button type="button" className="tv4-btn" disabled={refresh.isPending} onClick={() => { setNotice(""); refresh.mutate(undefined, { onSuccess: () => setNotice("Đã cập nhật từ bài làm mới nhất.") }); }}><RefreshCw aria-hidden="true" size={17} />Cập nhật</button>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {errors.error ? <p className="tv4-notice" role="alert">{errorText(errors.error)}</p>
      : errors.isLoading ? <p className="tv4-notice">Đang tải…</p>
      : open ? <LessonGroup key={open.lessonId} card={open} recommendations={recommendations.data ?? []} classId={classId}
          onBack={() => setParams({})} notify={setNotice} />
      : lessons.length === 0 ? <section className="tv4-empty"><TeacherCat seed={3} className="tv4-cat tv4-cat--lg" /><h2>Cả lớp đang ổn</h2><p>Chưa có câu nào đang sai ở lần làm gần nhất.</p></section>
      : <>
        <div className="tv4-seg" role="group" aria-label="Cách xem">
          <button type="button" aria-pressed={view === "lessons"} onClick={() => setParams({})}>Theo bài học <b>{lessons.length}</b></button>
          <button type="button" aria-pressed={view === "students"} onClick={() => setParams({ view: "students" })}>Theo học sinh <b>{students.length}</b></button>
        </div>
        {view === "students"
          ? <StudentGrid students={students} pendingByStudent={pendingByStudent} deliveredStudents={deliveredStudents} from={`${location.pathname}${location.search}`} />
          : <LessonGrid lessons={lessons} classSize={campus.classes.find((item) => item.id === classId)?.studentCount} onOpen={(id) => setParams({ lesson: String(id) })} />}
      </>}
  </div>;
}
