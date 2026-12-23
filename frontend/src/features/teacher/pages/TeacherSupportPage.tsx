import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { TeacherDifficultyGroup, TeacherRecommendation } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { isRecogniserError } from "../campus/supportErrors";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { errorText, ReviewBar, useRecommendationReview } from "./SupportReview";
import "./teacherSupport.css";

const FACE_COLORS = ["#e0594a", "#3b82f6", "#16a34a", "#9333ea", "#f59e0b", "#0891b2"];
const faceInitial = (name: string) => (name.trim().split(/\s+/).at(-1)?.[0] ?? "?").toLocaleUpperCase("vi-VN");

type Student = { id: number; name: string; wrong: number };
type LessonCard = { lessonId: number; title: string; students: Map<number, Student>; errors: Map<string, number>; skillCodes: Set<string> };

function buildLessons(groups: TeacherDifficultyGroup[]): LessonCard[] {
  const lessons = new Map<number, LessonCard>();
  for (const group of groups) {
    if (isRecogniserError(group.errorCode)) continue;
    const card = lessons.get(group.lessonId) ?? { lessonId: group.lessonId, title: group.lessonTitle, students: new Map(), errors: new Map(), skillCodes: new Set() };
    card.errors.set(group.errorName, (card.errors.get(group.errorName) ?? 0) + group.students.length);
    group.skillCodes.forEach((code) => card.skillCodes.add(code));
    for (const student of group.students) {
      const known = card.students.get(student.studentId);
      card.students.set(student.studentId, { id: student.studentId, name: student.fullName, wrong: (known?.wrong ?? 0) + student.occurrences });
    }
    lessons.set(group.lessonId, card);
  }
  return [...lessons.values()].sort((a, b) => b.students.size - a.students.size);
}

const topError = (card: LessonCard) => [...card.errors.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

function LessonGrid({ lessons, onOpen }: { lessons: LessonCard[]; onOpen: (id: number) => void }) {
  return <div className="tv4-support-grid">{lessons.map((card) => {
    const faces = [...card.students.values()];
    return <article className="tv4-support-card" key={card.lessonId}>
      <div className="tv4-support-top"><TeacherCat seed={card.lessonId} /><span className="tv4-need">⚠ {faces.length} em cần giúp</span></div>
      <h2>{stripSkillCode(card.title)}</h2>
      <div className="tv4-faces" aria-hidden="true">{faces.slice(0, 5).map((student, index) => <i key={student.id} style={{ background: FACE_COLORS[index % FACE_COLORS.length] }}>{faceInitial(student.name)}</i>)}{faces.length > 5 && <i style={{ background: "#64748b" }}>+{faces.length - 5}</i>}</div>
      <p className="tv4-kind">Hay nhầm: <b>{topError(card)}</b></p>
      <button type="button" className="tv4-btn" onClick={() => onOpen(card.lessonId)}>Xem nhóm →</button>
    </article>;
  })}</div>;
}

function LessonGroup({ card, recommendations, classId, onBack, notify }: {
  card: LessonCard; recommendations: TeacherRecommendation[]; classId: number; onBack: () => void; notify: (text: string) => void;
}) {
  const location = useLocation();
  const students = [...card.students.values()].sort((a, b) => b.wrong - a.wrong);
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
  const { submit, busy, dialog } = useRecommendationReview(classId, recommendations, notify);
  const chosen = students.filter((student) => picked.has(student.id) && pendingByStudent.has(student.id)).map((student) => pendingByStudent.get(student.id)!);

  return <section className="tv4-group">
    <div className="tv4-group-head"><button type="button" className="tv4-back" onClick={onBack}><ChevronLeft aria-hidden="true" size={18} />Tất cả bài học</button>
      <h2>{stripSkillCode(card.title)}</h2></div>
    <ul className="tv4-students">{students.map((student) => {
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
          <span className="tv4-wrong" title="Số lần làm sai">{student.wrong} lần sai</span>
          {rec ? <span className="tv4-rec">{rec.suggestedExerciseTitle}</span>
            : delivered ? <span className="tv4-done">Đã giao ôn tập</span> : <span className="tv4-rec">Chưa có đề xuất</span>}
        </div>
      </li>;
    })}</ul>
    <ReviewBar chosen={chosen} busy={busy} onSubmit={submit}
      emptyText={pendingByStudent.size ? "Chọn em để giao ôn tập" : "Chưa có đề xuất cho nhóm này. Bấm Cập nhật ở đầu trang."} />
    {dialog}
  </section>;
}

/** Hỗ trợ học sinh: lesson cards of the class → the group of students → (one student's own page) / one-click review assignment. */
export function TeacherSupportPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const enabled = Boolean(campus && !campus.pendingApproval && classId !== null);
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState("");
  const groups = useQuery({ queryKey: ["teacher", "difficulty-groups", classId], queryFn: () => teacherApi.difficultyGroups(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const refresh = useMutation({
    mutationFn: () => teacherApi.refreshRecommendations(classId ?? 0),
    onSuccess: async () => { setNotice("Đã cập nhật đề xuất từ dữ liệu mới nhất."); await cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classId] }); },
    onError: (error) => setNotice(errorText(error)),
  });
  const lessons = useMemo(() => buildLessons(groups.data ?? []), [groups.data]);
  const openId = Number(params.get("lesson")) || null;
  const open = lessons.find((card) => card.lessonId === openId);

  if (!campus) return null;
  if (campus.pendingApproval) return <section className="card teacher-panel tc-empty" role="alert"><h2>Tài khoản giáo viên đang chờ phê duyệt</h2></section>;
  if (classId === null) return <section className="card teacher-panel tc-empty"><h2>Bạn chưa có lớp học nào</h2><Link className="tv4-btn" to="/teacher/classes">Tạo lớp</Link></section>;

  return <div className="tv4-support">
    <TeacherPageHeader tag="HỖ TRỢ HỌC SINH" title="Em nào cần giúp?" seed={5} count={groups.data ? `${lessons.length} bài cần chú ý` : undefined}
      action={<button type="button" className="tv4-btn" disabled={refresh.isPending} onClick={() => refresh.mutate()}><RefreshCw aria-hidden="true" size={17} />Cập nhật</button>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {groups.error ? <p className="tv4-notice" role="alert">{errorText(groups.error)}</p>
      : groups.isLoading ? <p className="tv4-notice">Đang tải…</p>
      : open ? <LessonGroup key={open.lessonId} card={open} recommendations={recommendations.data ?? []} classId={classId}
          onBack={() => setParams({})} notify={setNotice} />
      : lessons.length === 0 ? <section className="tv4-empty"><TeacherCat seed={3} className="tv4-cat tv4-cat--lg" /><h2>Cả lớp đang ổn</h2><p>Chưa có bài học nào cần chú ý.</p></section>
      : <LessonGrid lessons={lessons} onOpen={(id) => setParams({ lesson: String(id) })} />}
  </div>;
}
