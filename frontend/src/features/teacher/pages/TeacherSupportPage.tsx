import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, RefreshCw } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import type { TeacherLearningSnapshot, TeacherRecommendation } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { groupByLesson, groupByStudent, groupLessonsByTopic, type LessonErrors, type StudentErrors } from "../campus/currentErrors";
import { LEVEL_LABEL, levelOf } from "../campus/skillMastery";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { errorText, ReviewBar, suggestionKey, useRecommendationReview, useSupportRefresh } from "./SupportReview";
import "./teacherSupport.css";

function LessonGrid({ lessons, classSize, onOpen }: { lessons: LessonErrors[]; classSize: number | undefined; onOpen: (id: number) => void }) {
  return <div className="tv4-support-grid">{lessons.map((card) => {
    const share = classSize ? Math.min(100, Math.round(card.students.length / classSize * 100)) : null;
    const top = card.questions[0];
    return <article className="tv4-support-card" key={card.lessonId}>
      <div className="tv4-support-top"><TeacherCat seed={card.lessonId} /><span className="tv4-need">⚠ {card.students.length} em cần giúp</span></div>
      <h2>{stripSkillCode(card.title)}</h2>
      <div className="tv4-faces" aria-hidden="true">{card.students.slice(0, 5).map((student) => <TeacherCat key={student.id} seed={student.id} className="tv4-face" />)}{card.students.length > 5 && <i>+{card.students.length - 5}</i>}</div>
      {share !== null && <div className="tv4-share" title={`${card.students.length}/${classSize} em trong lớp`}><span><i style={{ width: `${share}%` }} /></span><b>{share}% lớp</b></div>}
      {top && <p className="tv4-kind tv4-kind--sub">Nhiều em sai nhất: <b>{top.title}</b>{top.studentIds.size > 1 ? ` (${top.studentIds.size} em)` : ""}</p>}
      <button type="button" className="tv4-btn" onClick={() => onOpen(card.lessonId)}>Xem nhóm →</button>
    </article>;
  })}</div>;
}

/** The lesson cards under the topic each lesson belongs to, so it is clear which lessons are part of the same chủ đề. */
function TopicSections({ lessons, curriculum, classSize, onOpen }: {
  lessons: LessonErrors[]; curriculum: { id: number; topicName: string }[]; classSize: number | undefined; onOpen: (id: number) => void;
}) {
  const sections = useMemo(() => groupLessonsByTopic(lessons, curriculum), [lessons, curriculum]);
  const named = sections.some((section) => section.topic !== "");
  return <div className="tv4-topics">{sections.map((section) => <section className="tv4-topic" key={section.topic} aria-label={section.topic || "Chủ đề khác"}>
    {named && <h2 className="tv4-topic-head"><i className="tv4-topic-ico" aria-hidden="true"><BookOpen size={20} /></i>
      <span className="tv4-topic-text"><em>Chủ đề</em><b>{section.topic || "Chủ đề khác"}</b></span>
      <small>{section.lessons.length} bài có em cần giúp</small></h2>}
    <LessonGrid lessons={section.lessons} classSize={classSize} onOpen={onOpen} />
  </section>)}</div>;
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
        {pending > 0 ? <span className="tv4-done">{pending} câu nên ôn</span>
          : deliveredStudents.has(student.id) && <span className="tv4-done">Đã giao ôn tập</span>}</span>
      <span className="tv4-btn">Xem em này →</span>
    </Link>;
  })}</div>;
}

type LearningSkill = TeacherLearningSnapshot["skills"][number];

/** How the student stands in the skill of the lesson: level, the latest test, and the practice right/wrong. */
function Mastery({ skill, loading }: { skill: LearningSkill | undefined; loading: boolean }) {
  if (!skill) return <div className="tv4-mastery tv4-mastery--none"><span className="tv4-lv tv4-lv--new">{loading ? "Đang tải…" : "Chưa có dữ liệu"}</span></div>;
  const level = levelOf(skill);
  const practiceWrong = Math.max(0, skill.practiceAttempts - skill.practiceCorrect);
  const hasTest = skill.completedAssessments > 0 && skill.latestAssessmentTotal !== null;
  return <div className="tv4-mastery" aria-label="Mức thành thạo">
    <span className={`tv4-lv tv4-lv--${level}`}>{LEVEL_LABEL[level]}</span>
    <dl>
      <div><dt>Kiểm tra gần nhất</dt><dd>{hasTest
        ? <><b className="is-right">{skill.latestAssessmentCorrect}</b> đúng · <b className="is-wrong">{(skill.latestAssessmentTotal ?? 0) - (skill.latestAssessmentCorrect ?? 0)}</b> sai</>
        : <span className="tv4-none">Chưa làm</span>}</dd></div>
      <div><dt>Luyện tập</dt><dd>{skill.practiceAttempts > 0
        ? <><b className="is-right">{skill.practiceCorrect}</b> đúng · <b className="is-wrong">{practiceWrong}</b> sai</>
        : <span className="tv4-none">Chưa luyện</span>}</dd></div>
    </dl>
  </div>;
}

function LessonGroup({ card, topic, recommendations, classId, onBack, notify }: {
  card: LessonErrors; topic: string; recommendations: TeacherRecommendation[]; classId: number; onBack: () => void; notify: (text: string) => void;
}) {
  const location = useLocation();
  const { pendingByStudent, decided } = useMemo(() => {
    const pending = new Map<number, TeacherRecommendation[]>();
    const status = new Map<string, string>();
    for (const item of recommendations) {
      if (item.status === "PENDING") { if (item.lessonId === card.lessonId) pending.set(item.studentId, [...(pending.get(item.studentId) ?? []), item]); }
      else status.set(suggestionKey(item), item.status);
    }
    return { pendingByStudent: pending, decided: status };
  }, [recommendations, card.lessonId]);
  // Everybody with suggestions starts selected; the teacher unticks the ones to leave out (works whenever the suggestions arrive).
  const [left, setLeft] = useState<Set<number>>(() => new Set());
  const isPicked = (id: number) => pendingByStudent.has(id) && !left.has(id);
  const allPicked = pendingByStudent.size > 0 && [...pendingByStudent.keys()].every(isPicked);
  const { submit, busy, dialog } = useRecommendationReview(classId, notify);
  const learning = useQueries({ queries: card.students.map((student) => ({
    queryKey: ["teacher", "student", student.id, "learning"], queryFn: () => teacherApi.studentLearning(student.id), staleTime: 60_000,
  })) });
  const chosen = card.students.filter((student) => isPicked(student.id)).flatMap((student) => pendingByStudent.get(student.id) ?? []);

  return <section className="tv4-group">
    <div className="tv4-group-head"><button type="button" className="tv4-back" onClick={onBack}><ChevronLeft aria-hidden="true" size={18} />Tất cả bài học</button>
      <div><h2>{stripSkillCode(card.title)}</h2>{topic && <p className="tv4-group-topic"><BookOpen aria-hidden="true" size={16} />Chủ đề: <b>{topic}</b></p>}</div></div>
    {pendingByStudent.size > 1 && <label className="tv4-selectall">
      <input type="checkbox" checked={allPicked} onChange={() => setLeft(allPicked ? new Set(pendingByStudent.keys()) : new Set())} />
      Chọn cả {pendingByStudent.size} em đã có đề xuất
    </label>}
    <ul className="tv4-students">{card.students.map((student, index) => {
      const recs = pendingByStudent.get(student.id) ?? [];
      const delivered = student.questions.filter((item) => ["ACCEPTED", "MODIFIED"].includes(decided.get(suggestionKey(item)) ?? "")).length;
      const query = learning[index];
      const skill = query?.data?.skills.find((item) => card.skillCodes.has(item.skillCode));
      return <li key={student.id} className="tv4-student">
        <div className="tv4-student-row">
          <input type="checkbox" aria-label={`Chọn ${student.name}`} disabled={!recs.length} checked={isPicked(student.id)}
            onChange={() => setLeft((old) => { const next = new Set(old); if (next.has(student.id)) next.delete(student.id); else next.add(student.id); return next; })} />
          <Link to={`/teacher/errors/students/${student.id}`} state={{ from: `${location.pathname}${location.search}` }} className="tv4-student-link">
            <TeacherCat seed={student.id} className="tv4-cat" />
            <span className="tv4-student-name">{student.name}</span>
          </Link>
          <Mastery skill={skill} loading={Boolean(query?.isLoading)} />
          <span className="tv4-student-side">
            <span className="tv4-wrong" title="Số câu lần làm gần nhất còn sai">{student.questions.length} câu đang sai</span>
            {recs.length > 0 ? <span className="tv4-rec">{recs.length} câu nên ôn</span>
              : delivered > 0 ? <span className="tv4-done">Đã giao ôn tập</span>
                : <span className="tv4-rec">Chưa có đề xuất</span>}
          </span>
        </div>
      </li>;
    })}</ul>
    <ReviewBar classId={classId} chosen={chosen} busy={busy} onSubmit={submit} canShare
      emptyText={pendingByStudent.size ? "Chọn em để giao ôn tập"
        : "Chưa có đề xuất mới cho nhóm này. Bấm Cập nhật ở đầu trang."} />
    {dialog}
  </section>;
}

/** Hỗ trợ học sinh: lesson cards of the class (under their topic) → the group of students → (one student's own page) / one-click review assignment. */
export function TeacherSupportPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const enabled = Boolean(campus && !campus.pendingApproval && classId !== null);
  const [params, setParams] = useSearchParams();
  const [notice, setNotice] = useState("");
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const curriculum = useQuery({ queryKey: ["teacher", classId, "curriculum"], queryFn: () => teacherApi.curriculum(classId ?? 0), enabled, retry: false });
  const refresh = useSupportRefresh(classId);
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
  const topicOf = (lessonId: number) => curriculum.data?.find((item) => item.id === lessonId)?.topicName ?? "";

  if (!campus) return null;
  if (campus.pendingApproval) return <section className="card teacher-panel tc-empty" role="alert"><h2>Tài khoản giáo viên đang chờ phê duyệt</h2></section>;
  if (classId === null) return <section className="card teacher-panel tc-empty"><h2>Bạn chưa có lớp học nào</h2><Link className="tv4-btn" to="/teacher/classes">Tạo lớp</Link></section>;

  const classSize = campus.classes.find((item) => item.id === classId)?.studentCount;
  return <div className="tv4-support">
    <TeacherPageHeader tag="HỖ TRỢ HỌC SINH" title="Em nào cần giúp?" seed={5} count={errors.data ? `${students.length} em · ${lessons.length} bài` : undefined}
      action={<button type="button" className="tv4-btn" disabled={refresh.pending} onClick={() => { setNotice(""); void refresh.refresh().then(() => setNotice("Đã cập nhật từ bài làm mới nhất.")); }}><RefreshCw aria-hidden="true" size={17} />Cập nhật</button>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {errors.error ? <p className="tv4-notice" role="alert">{errorText(errors.error)}</p>
      : errors.isLoading ? <p className="tv4-notice">Đang tải…</p>
      : open ? <LessonGroup key={open.lessonId} card={open} topic={topicOf(open.lessonId)} recommendations={recommendations.data ?? []} classId={classId}
          onBack={() => setParams({})} notify={setNotice} />
      : lessons.length === 0 ? <section className="tv4-empty"><TeacherCat seed={3} className="tv4-cat tv4-cat--lg" /><h2>Cả lớp đang ổn</h2><p>Chưa có câu nào đang sai ở lần làm gần nhất.</p></section>
      : <>
        <div className="tv4-seg" role="group" aria-label="Cách xem">
          <button type="button" aria-pressed={view === "lessons"} onClick={() => setParams({})}>Theo bài học <b>{lessons.length}</b></button>
          <button type="button" aria-pressed={view === "students"} onClick={() => setParams({ view: "students" })}>Theo học sinh <b>{students.length}</b></button>
        </div>
        {view === "students"
          ? <StudentGrid students={students} pendingByStudent={pendingByStudent} deliveredStudents={deliveredStudents} from={`${location.pathname}${location.search}`} />
          : <TopicSections lessons={lessons} curriculum={curriculum.data ?? []} classSize={classSize} onOpen={(id) => setParams({ lesson: String(id) })} />}
      </>}
  </div>;
}
