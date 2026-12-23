import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Clock, UserRound, X } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { isRecogniserError } from "../campus/supportErrors";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { AnswerReview, useStudentWrongAnswers, type WrongAnswer } from "./SupportEvidence";
import { errorText, ReviewBar, useRecommendationReview } from "./SupportReview";
import { ErrorTag } from "./ErrorTag";
import "./teacherSupport.css";

const day = (value: string) => new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(new Date(value));
const hour = (value: string) => new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
const contextLabel = (context: string) => (context === "PRACTICE" ? "Luyện tập" : "Kiểm tra");

type ExerciseCard = { key: string; title: string; items: WrongAnswer[] };

function AnswerDialog({ card, classId, studentId, onClose }: { card: ExerciseCard; classId: number; studentId: number; onClose: () => void }) {
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return <div className="tv4-overlay" onClick={onClose}>
    <div className="tv4-dialog" role="dialog" aria-modal="true" aria-label={card.title} onClick={(event) => event.stopPropagation()}>
      <header><h2>{card.title}</h2><button type="button" className="tv4-dialog-close" aria-label="Đóng" onClick={onClose}><X aria-hidden="true" size={20} /></button></header>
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
  const [notice, setNotice] = useState("");
  const enabled = classId !== null && studentId > 0;
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const evidence = useQuery({ queryKey: ["teacher", "evidence-groups", classId], queryFn: () => teacherApi.evidenceGroups(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const pairs = useMemo(() => (evidence.data ?? []).filter((pair) => !isRecogniserError(pair.errorCode) && pair.students.some((item) => item.studentId === studentId)), [evidence.data, studentId]);
  const wrong = useStudentWrongAnswers(classId ?? 0, studentId, pairs);
  const pending = (recommendations.data ?? []).filter((item) => item.studentId === studentId && item.status === "PENDING");
  const { submit, busy, dialog } = useRecommendationReview(classId ?? 0, recommendations.data ?? [], setNotice);

  const student = roster.data?.find((item) => item.id === studentId);
  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/errors";
  const errorCounts = new Map<string, { name: string; count: number }>();
  for (const item of wrong.rows) errorCounts.set(item.errorCode, { name: item.errorName, count: (errorCounts.get(item.errorCode)?.count ?? 0) + 1 });
  const cards = new Map<string, ExerciseCard>();
  for (const item of wrong.rows.filter((row) => !filter || row.errorCode === filter)) {
    const key = `${item.skillCode}|${item.exerciseTitle}`;
    cards.set(key, { key, title: item.exerciseTitle, items: [...(cards.get(key)?.items ?? []), item] });
  }
  const list = [...cards.values()].sort((a, b) => b.items.length - a.items.length);
  const open = list.find((card) => card.key === openKey);

  if (!campus) return null;
  return <div className="tv4-support">
    <button type="button" className="tv4-back tv4-back--solo" onClick={() => navigate(backPath)}><ChevronLeft aria-hidden="true" size={18} />Quay lại</button>
    <TeacherPageHeader tag="EM CẦN GIÚP" title={student?.fullName ?? (roster.isLoading ? "Đang tải…" : "Không tìm thấy học sinh")} seed={studentId}
      count={wrong.loading ? undefined : `${wrong.rows.length} câu sai`}
      action={student && <Link className="tv4-btn" to={`/teacher/students/${studentId}/learning`} state={{ from: `${location.pathname}${location.search}` }}><UserRound aria-hidden="true" size={17} />Hồ sơ học tập</Link>} />
    {notice && <p className="tv4-notice" role="status">{notice}</p>}
    {(evidence.error || wrong.failed) ? <p className="tv4-notice" role="alert">{errorText(evidence.error ?? new Error("Không tải được các câu sai."))}</p>
      : (evidence.isLoading || wrong.loading) ? <p className="tv4-notice">Đang tải các câu sai…</p>
      : !wrong.rows.length ? <section className="tv4-empty"><TeacherCat seed={studentId} className="tv4-cat tv4-cat--lg" /><h2>Chưa có câu sai nào</h2></section>
      : <>
        <div className="tv4-filter" role="group" aria-label="Lọc theo lỗi">
          <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>Tất cả <b>{wrong.rows.length}</b></button>
          {[...errorCounts.entries()].map(([code, info]) => <button type="button" key={code} aria-pressed={filter === code} onClick={() => setFilter(code)}>{info.name} <b>{info.count}</b></button>)}
        </div>
        <div className="tv4-wa-grid">{list.map((card) => {
          const contexts = [...new Set(card.items.map((item) => contextLabel(item.context)))];
          const errors = new Map(card.items.map((item) => [item.errorCode, item.errorName]));
          return <button type="button" className="tv4-wa-card" key={card.key} onClick={() => setOpenKey(card.key)} aria-label={`Xem ${card.title}`}>
            <span className="tv4-wa-top"><span className="tv4-wa-title">{card.title}</span><span className="tv4-wrong">{card.items.length} lần sai</span></span>
            <span className="tv4-wa-tags">{contexts.map((label) => <span className="tv4-chip" key={label}>{label}</span>)}
              <span className="tv4-chip"><Clock aria-hidden="true" size={13} />{day(card.items[0].observedAt)}</span></span>
            <span className="tv4-wa-tags">{[...errors.entries()].map(([code, name]) => <ErrorTag key={code} code={code} name={name} />)}</span>
          </button>;
        })}</div>
      </>}
    {open && classId !== null && <AnswerDialog card={open} classId={classId} studentId={studentId} onClose={() => setOpenKey(null)} />}
    {pending.length > 0 && <ReviewBar chosen={pending} busy={busy} onSubmit={submit} emptyText="" />}
    {dialog}
  </div>;
}
