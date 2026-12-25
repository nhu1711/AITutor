import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Clock, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { TeacherCurrentError } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { dayMonth, hourMinute } from "../campus/dates";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { AttemptDialog } from "./SupportEvidence";
import { SupportLessonBars } from "./SupportLessonBars";
import { errorText, RecommendationCard, useRecommendationReview, useSuggestionRefresh } from "./SupportReview";
import "./teacherSupport.css";

const day = dayMonth;
const hour = hourMinute;
const contextLabel = (context: string) => (context === "PRACTICE" ? "Luyện tập" : "Kiểm tra");

const REVIEWS_SHOWN = 3;

function AnswerDialog({ item, classId, studentId, onClose }: { item: TeacherCurrentError; classId: number; studentId: number; onClose: () => void }) {
  return <AttemptDialog title={item.exerciseTitle} note="Lần làm gần nhất còn sai" classId={classId} studentId={studentId} attemptId={item.attemptId} onClose={onClose}
    chips={<>
      <span className="tv4-chip">{contextLabel(item.context)}</span>
      <span className="tv4-chip"><Clock aria-hidden="true" size={13} />{day(item.observedAt)} · {hour(item.observedAt)}</span>
      <span className="tv4-chip">Lượt {item.attemptNumber}</span>
      <span className="tv4-chip tv4-chip--code">{item.exerciseCode}</span>
      <span className="tv4-chip">{stripSkillCode(item.lessonTitle)}</span>
    </>} />;
}

/** One student's own page: the questions they currently have wrong (latest attempt wrong), the suggested review, and each answer. */
export function TeacherSupportStudentPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const navigate = useNavigate();
  const location = useLocation();
  const { studentId: rawId = "" } = useParams();
  const studentId = Number(rawId);
  const [searchParams] = useSearchParams();
  const [pickedLesson, setLessonFilter] = useState<number | null>(() => Number(searchParams.get("lesson")) || null);
  const [openKey, setOpenKey] = useState<number | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [notice, setNotice] = useState("");
  const enabled = classId !== null && studentId > 0;
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  useSuggestionRefresh(classId, enabled, setNotice);
  const wrong = useMemo(() => (errors.data ?? []).filter((item) => item.studentId === studentId), [errors.data, studentId]);
  const pending = (recommendations.data ?? []).filter((item) => item.studentId === studentId && item.status === "PENDING")
    .sort((a, b) => b.wrongQuestionCount - a.wrongQuestionCount);
  const delivered = (recommendations.data ?? []).filter((item) => item.studentId === studentId && (item.status === "ACCEPTED" || item.status === "MODIFIED"))
    .sort((a, b) => b.id - a.id);
  const { submit, busy, dialog } = useRecommendationReview(classId ?? 0, recommendations.data ?? [], setNotice);

  const student = roster.data?.find((item) => item.id === studentId);
  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/errors";
  const lessons = useMemo(() => {
    const counts = new Map<number, { key: number; name: string; count: number }>();
    for (const item of wrong) counts.set(item.lessonId, { key: item.lessonId, name: stripSkillCode(item.lessonTitle), count: (counts.get(item.lessonId)?.count ?? 0) + 1 });
    return Array.from(counts.values());
  }, [wrong]);
  // A lesson asked for in the link (?lesson=) only applies while the student still has wrong questions in it.
  const lessonFilter = lessons.some((item) => item.key === pickedLesson) ? pickedLesson : null;
  const list = wrong.filter((item) => lessonFilter === null || item.lessonId === lessonFilter);
  const open = wrong.find((item) => item.exerciseId === openKey);

  if (!campus) return null;
  const shownReviews = showAllReviews ? pending : pending.slice(0, REVIEWS_SHOWN);
  const topLesson = lessons.slice().sort((a, b) => b.count - a.count)[0];
  return <div className="tv4-support">
    <button type="button" className="tv4-back tv4-back--solo" onClick={() => navigate(backPath)}><ChevronLeft aria-hidden="true" size={18} />Quay lại</button>
    <TeacherPageHeader tag="EM CẦN GIÚP" title={student?.fullName ?? (roster.isLoading ? "Đang tải…" : "Không tìm thấy học sinh")} seed={studentId}
      action={student && <Link className="tv4-btn" to={`/teacher/students/${studentId}/learning`} state={{ from: `${location.pathname}${location.search}` }}><UserRound aria-hidden="true" size={17} />Hồ sơ học tập</Link>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {errors.error ? <p className="tv4-notice" role="alert">{errorText(errors.error)}</p>
      : errors.isLoading ? <p className="tv4-notice">Đang tải các câu sai…</p>
      : !wrong.length ? <section className="tv4-empty"><TeacherCat seed={studentId} className="tv4-cat tv4-cat--lg" /><h2>Em không còn câu nào đang sai</h2><p>Ở lần làm gần nhất, em đã trả lời đúng mọi câu.</p></section>
      : <>
        <section className="tv4-sum" aria-label="Tóm tắt">
          <p className="tv4-sum-main">Sai nhiều ở: <b>{stripSkillCode(topLesson.name)}</b></p>
          <dl>
            <div><dt>câu đang sai</dt><dd>{wrong.length}</dd></div>
            <div><dt>bài cần ôn</dt><dd>{lessons.length}</dd></div>
            <div><dt>đề xuất ôn</dt><dd>{pending.length}</dd></div>
          </dl>
        </section>

        <section className="tv4-panel" aria-label="Nên ôn ngay">
          <div className="tv4-panel-head"><h2>Nên ôn ngay</h2>{pending.length > 0 && <span className="tv4-panel-note">{pending.length} đề xuất cho riêng em</span>}</div>
          {pending.length === 0
            ? delivered.length > 0
              ? <ul className="tv4-delivered">{delivered.slice(0, REVIEWS_SHOWN).map((rec) => <li key={rec.id}>
                <span className="tv4-done">Đã giao ôn tập</span><b>{rec.skillName}</b>
                <Link className="tv4-link" to="/teacher/assignments">Xem ở Bài đã giao</Link>
              </li>)}</ul>
              : <p className="tv4-panel-empty">Chưa có đề xuất. Bấm Cập nhật ở trang Hỗ trợ nếu em vừa làm bài mới.</p>
            : <>
              <div className="tv4-rec-grid">{shownReviews.map((rec) => <RecommendationCard key={rec.id} rec={rec} busy={busy} onSubmit={submit} />)}</div>
              {pending.length > REVIEWS_SHOWN && <button type="button" className="tv4-link" onClick={() => setShowAllReviews((value) => !value)}>
                {showAllReviews ? "Thu gọn" : `Xem thêm ${pending.length - REVIEWS_SHOWN} đề xuất`}</button>}
            </>}
        </section>

        {lessons.length > 1 && <SupportLessonBars lessons={lessons} selected={lessonFilter} onSelect={setLessonFilter} />}

        <section className="tv4-panel" aria-label="Câu đang sai">
          <div className="tv4-panel-head"><h2>Câu đang sai</h2><span className="tv4-panel-note">Bấm vào một câu để xem em đã trả lời gì</span></div>
          <div className="tv4-wa-grid">{list.map((item) => <button type="button" className="tv4-wa-card" key={item.exerciseId} onClick={() => setOpenKey(item.exerciseId)} aria-label={`Xem ${item.exerciseTitle}`}>
            <span className="tv4-wa-top"><span className="tv4-wa-title">{item.exerciseTitle}</span><span className="tv4-wrong">{contextLabel(item.context)}</span></span>
            <span className="tv4-wa-tags">
              <span className="tv4-chip tv4-chip--code" title="Mã câu hỏi trong thư viện">{item.exerciseCode}</span>
              {lessons.length > 1 && <span className="tv4-chip">{stripSkillCode(item.lessonTitle)}</span>}
            </span>
            <span className="tv4-wa-meta"><Clock aria-hidden="true" size={13} />Lần làm gần nhất {day(item.observedAt)} · lượt {item.attemptNumber}</span>
          </button>)}</div>
        </section>
      </>}
    {open && classId !== null && <AnswerDialog item={open} classId={classId} studentId={studentId} onClose={() => setOpenKey(null)} />}
    {dialog}
  </div>;
}
