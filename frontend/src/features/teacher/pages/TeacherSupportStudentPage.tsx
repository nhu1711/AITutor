import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Clock, UserRound, X } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { isRecogniserError } from "../campus/supportErrors";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { AnswerReview, useStudentWrongAnswers, type WrongAnswer } from "./SupportEvidence";
import { errorText, RecommendationCard, useRecommendationReview } from "./SupportReview";
import { ErrorTag } from "./ErrorTag";
import { SupportErrorBars, type ErrorCount } from "./SupportErrorBars";
import "./teacherSupport.css";

const day = (value: string) => new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(new Date(value));
const hour = (value: string) => new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const contextLabel = (context: string) => (context === "PRACTICE" ? "Luyện tập" : "Kiểm tra");

const REVIEWS_SHOWN = 3;

type ExerciseCard = { key: string; title: string; items: WrongAnswer[] };

function AnswerDialog({ card, classId, studentId, onClose }: { card: ExerciseCard; classId: number; studentId: number; onClose: () => void }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return <div className="tv4-overlay" onClick={onClose}>
    <div className="tv4-dialog" role="dialog" aria-modal="true" aria-label={card.title} onClick={(event) => event.stopPropagation()}>
      <header><div><h2>{card.title}</h2><p>{card.items.length} lần sai</p></div><button type="button" className="tv4-dialog-close" aria-label="Đóng" onClick={onClose}><X aria-hidden="true" size={20} /></button></header>
      <ol className="tv4-attempts">{card.items.map((item) => <li key={item.evidenceId}>
        <div className="tv4-attempt-tags">
          <span className="tv4-chip">{contextLabel(item.context)}</span>
          <span className="tv4-chip"><Clock aria-hidden="true" size={13} />{day(item.observedAt)} · {hour(item.observedAt)}</span>
          <span className="tv4-chip">Lượt {item.attemptNumber}</span>
          <ErrorTag code={item.errorCode} name={item.errorName} />
        </div>
        <AnswerReview classId={classId} studentId={studentId} attemptId={item.attemptId} title={item.exerciseTitle} />
      </li>)}</ol>
    </div>
  </div>;
}

/** One student's own page: every exercise they got wrong as a card (kind, time, error), tap a card to see the answers. */
export function TeacherSupportStudentPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const navigate = useNavigate();
  const location = useLocation();
  const { studentId: rawId = "" } = useParams();
  const studentId = Number(rawId);
  const [filter, setFilter] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [notice, setNotice] = useState("");
  const enabled = classId !== null && studentId > 0;
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const evidence = useQuery({ queryKey: ["teacher", "evidence-groups", classId], queryFn: () => teacherApi.evidenceGroups(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const pairs = useMemo(() => (evidence.data ?? []).filter((pair) => !isRecogniserError(pair.errorCode) && pair.students.some((item) => item.studentId === studentId)), [evidence.data, studentId]);
  const wrong = useStudentWrongAnswers(classId ?? 0, studentId, pairs);
  const pending = (recommendations.data ?? []).filter((item) => item.studentId === studentId && item.status === "PENDING")
    .sort((a, b) => b.evidenceAttemptCount - a.evidenceAttemptCount);
  const delivered = (recommendations.data ?? []).filter((item) => item.studentId === studentId && (item.status === "ACCEPTED" || item.status === "MODIFIED"))
    .sort((a, b) => b.id - a.id);
  const { submit, busy, dialog } = useRecommendationReview(classId ?? 0, recommendations.data ?? [], setNotice);

  const student = roster.data?.find((item) => item.id === studentId);
  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/errors";
  const errorCounts = new Map<string, ErrorCount>();
  for (const item of wrong.rows) errorCounts.set(item.errorCode, { code: item.errorCode, name: item.errorName, count: (errorCounts.get(item.errorCode)?.count ?? 0) + 1 });
  const cards = new Map<string, ExerciseCard>();
  for (const item of wrong.rows.filter((row) => !filter || row.errorCode === filter)) {
    const key = `${item.skillCode}|${item.exerciseTitle}`;
    cards.set(key, { key, title: item.exerciseTitle, items: [...(cards.get(key)?.items ?? []), item] });
  }
  const list = [...cards.values()].sort((a, b) => b.items.length - a.items.length);
  const open = list.find((card) => card.key === openKey);

  if (!campus) return null;
  const topError = [...errorCounts.values()].sort((x, y) => y.count - x.count)[0];
  const exerciseCount = new Set(wrong.rows.map((row) => `${row.skillCode}|${row.exerciseTitle}`)).size;
  const shownReviews = showAllReviews ? pending : pending.slice(0, REVIEWS_SHOWN);
  return <div className="tv4-support">
    <button type="button" className="tv4-back tv4-back--solo" onClick={() => navigate(backPath)}><ChevronLeft aria-hidden="true" size={18} />Quay lại</button>
    <TeacherPageHeader tag="EM CẦN GIÚP" title={student?.fullName ?? (roster.isLoading ? "Đang tải…" : "Không tìm thấy học sinh")} seed={studentId}
      action={student && <Link className="tv4-btn" to={`/teacher/students/${studentId}/learning`} state={{ from: `${location.pathname}${location.search}` }}><UserRound aria-hidden="true" size={17} />Hồ sơ học tập</Link>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {(evidence.error || wrong.failed) ? <p className="tv4-notice" role="alert">{errorText(evidence.error ?? new Error("Không tải được các câu sai."))}</p>
      : (evidence.isLoading || wrong.loading) ? <p className="tv4-notice">Đang tải các câu sai…</p>
      : !wrong.rows.length ? <section className="tv4-empty"><TeacherCat seed={studentId} className="tv4-cat tv4-cat--lg" /><h2>Chưa có câu sai nào</h2></section>
      : <>
        <section className="tv4-sum" aria-label="Tóm tắt">
          <p className="tv4-sum-main">Hay nhầm nhất: <b>{topError.name}</b></p>
          <dl>
            <div><dt>câu sai</dt><dd>{wrong.rows.length}</dd></div>
            <div><dt>bài đã sai</dt><dd>{exerciseCount}</dd></div>
            <div><dt>loại lỗi</dt><dd>{errorCounts.size}</dd></div>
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
              : <p className="tv4-panel-empty">Chưa có đề xuất. Em cần lặp lại cùng một lỗi ở ít nhất 2 lượt làm thì hệ thống mới đề xuất bài ôn. Bấm Cập nhật ở trang Hỗ trợ nếu vừa có dữ liệu mới.</p>
            : <>
              <div className="tv4-rec-grid">{shownReviews.map((rec) => <RecommendationCard key={rec.id} rec={rec} busy={busy} onSubmit={submit} />)}</div>
              {pending.length > REVIEWS_SHOWN && <button type="button" className="tv4-link" onClick={() => setShowAllReviews((open) => !open)}>
                {showAllReviews ? "Thu gọn" : `Xem thêm ${pending.length - REVIEWS_SHOWN} đề xuất`}</button>}
            </>}
        </section>

        <SupportErrorBars errors={[...errorCounts.values()]} selected={filter} onSelect={setFilter} />

        <section className="tv4-panel" aria-label="Bài đã làm sai">
          <div className="tv4-panel-head"><h2>Bài đã làm sai</h2><span className="tv4-panel-note">Bấm vào một bài để xem em đã trả lời gì</span></div>
          <div className="tv4-wa-grid">{list.map((card) => {
            const contexts = [...new Set(card.items.map((item) => contextLabel(item.context)))].join(" · ");
            const errors = new Map(card.items.map((item) => [item.errorCode, item.errorName]));
            return <button type="button" className="tv4-wa-card" key={card.key} onClick={() => setOpenKey(card.key)} aria-label={`Xem ${card.title}`}>
              <span className="tv4-wa-top"><span className="tv4-wa-title">{card.title}</span><span className="tv4-wrong">{card.items.length} lần sai</span></span>
              <span className="tv4-wa-tags">{[...errors.entries()].map(([code, name]) => <ErrorTag key={code} code={code} name={name} />)}</span>
              <span className="tv4-wa-meta"><Clock aria-hidden="true" size={13} />{contexts} · gần nhất {day(card.items[0].observedAt)}</span>
            </button>;
          })}</div>
        </section>
      </>}
    {open && classId !== null && <AnswerDialog card={open} classId={classId} studentId={studentId} onClose={() => setOpenKey(null)} />}
    {dialog}
  </div>;
}
