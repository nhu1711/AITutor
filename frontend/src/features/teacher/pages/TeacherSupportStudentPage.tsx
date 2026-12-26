import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Clock, Dumbbell, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { TeacherCurrentError } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { dayMonth, hourMinute } from "../campus/dates";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { AttemptDialog } from "./SupportEvidence";
import { SupportLessonBars } from "./SupportLessonBars";
import { errorText, ReviewBar, SuggestionCard, suggestionKey, useRecommendationReview, useSupportRefresh, type Swaps } from "./SupportReview";
import "./teacherSupport.css";

const day = dayMonth;
const hour = hourMinute;
const contextLabel = (context: string) => (context === "PRACTICE" ? "Luyện tập" : "Kiểm tra");

function AnswerDialog({ item, classId, studentId, onClose }: { item: TeacherCurrentError; classId: number; studentId: number; onClose: () => void }) {
  return <AttemptDialog title={item.exerciseTitle} note="Lần làm gần nhất còn sai" classId={classId} studentId={studentId} attemptId={item.attemptId} onClose={onClose}
    chips={<>
      <span className="tv4-chip">{contextLabel(item.context)}</span>
      <span className="tv4-chip"><Clock aria-hidden="true" size={13} />{day(item.observedAt)} · {hour(item.observedAt)}</span>
      <span className="tv4-chip">{stripSkillCode(item.lessonTitle)}</span>
    </>} />;
}

const BLOCKS = {
  PRACTICE: { title: "Làm sai khi luyện tập", empty: "Không có câu luyện tập nào đang sai.", icon: Dumbbell },
  ASSESSMENT: { title: "Làm sai khi kiểm tra", empty: "Không có câu kiểm tra nào đang sai.", icon: ClipboardCheck },
} as const;

/** The questions of one kind (practice or test) the student has wrong right now. */
function WrongBlock({ kind, items, showLesson, decided, onOpen }: {
  kind: keyof typeof BLOCKS; items: TeacherCurrentError[]; showLesson: boolean; decided: Map<string, string>; onOpen: (item: TeacherCurrentError) => void;
}) {
  const block = BLOCKS[kind];
  const Icon = block.icon;
  return <section className={`tv4-wblock tv4-wblock--${kind === "PRACTICE" ? "practice" : "test"}`} aria-label={block.title}>
    <header><span className="tv4-wblock-icon"><Icon aria-hidden="true" size={20} /></span><h3>{block.title}</h3>
      <b className="tv4-wblock-count">{items.length}<small> câu</small></b></header>
    {items.length === 0
      ? <p className="tv4-wblock-empty"><CheckCircle2 aria-hidden="true" size={18} />{block.empty}</p>
      : <ul>{items.map((item) => {
        const status = decided.get(suggestionKey(item));
        return <li key={item.exerciseId}>
          <button type="button" className="tv4-wq" onClick={() => onOpen(item)} aria-label={`Xem ${item.exerciseTitle}`}>
            <span className="tv4-wq-main">
              <span className="tv4-wq-title">{item.exerciseTitle}</span>
              {showLesson && <span className="tv4-wq-lesson">{stripSkillCode(item.lessonTitle)}</span>}
            </span>
            <span className="tv4-wq-side">
              {status === "REJECTED" ? <span className="tv4-skipped">Đã bỏ qua</span> : status ? <span className="tv4-done">Đã giao ôn</span> : null}
              <span className="tv4-wq-date"><Clock aria-hidden="true" size={12} />{day(item.observedAt)}</span>
            </span>
            <ChevronRight aria-hidden="true" size={18} className="tv4-wq-go" />
          </button>
        </li>;
      })}</ul>}
  </section>;
}

/** One student's own page: the review suggested for each wrong question, then the wrong questions split by practice / test. */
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
  const [notice, setNotice] = useState("");
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [swaps, setSwaps] = useState<Swaps>({});
  const enabled = classId !== null && studentId > 0;
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const recommendations = useQuery({ queryKey: ["teacher", "recommendations", classId], queryFn: () => teacherApi.recommendations(classId ?? 0), enabled });
  const { refresh } = useSupportRefresh(classId);
  const wrong = useMemo(() => (errors.data ?? []).filter((item) => item.studentId === studentId), [errors.data, studentId]);
  const mine = useMemo(() => (recommendations.data ?? []).filter((item) => item.studentId === studentId), [recommendations.data, studentId]);
  const pending = useMemo(() => mine.filter((item) => item.status === "PENDING")
    .sort((a, b) => Number(b.context === "ASSESSMENT") - Number(a.context === "ASSESSMENT") || a.lessonTitle.localeCompare(b.lessonTitle, "vi")
      || a.exerciseTitle.localeCompare(b.exerciseTitle, "vi")), [mine]);
  const delivered = mine.filter((item) => item.status === "ACCEPTED" || item.status === "MODIFIED");
  const deliveredCount = delivered.length;
  // Two wrong questions can be reviewed with the same exercise, so count the assignments the student actually got.
  const deliveredAssignments = new Set(delivered.map((item) => item.assignmentId).filter((id) => id != null)).size;
  const decided = useMemo(() => new Map(mine.filter((item) => item.status !== "PENDING").map((item) => [suggestionKey(item), item.status])), [mine]);
  const { submit, busy, dialog } = useRecommendationReview(classId ?? 0, setNotice);

  const chosen = pending.filter((item) => !excluded.has(suggestionKey(item)));
  const toggle = (key: string) => setExcluded((old) => { const next = new Set(old); if (next.has(key)) next.delete(key); else next.add(key); return next; });
  const allChosen = pending.length > 0 && chosen.length === pending.length;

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
            <div><dt>câu nên ôn</dt><dd>{pending.length}</dd></div>
          </dl>
        </section>

        <section className="tv4-panel tv4-panel--rec" aria-label="Nên ôn ngay">
          <div className="tv4-panel-head"><h2>Nên ôn ngay</h2>
            <span className="tv4-panel-note">{pending.length > 0 ? "Mỗi câu em làm sai ở lần gần nhất có một bài ôn gợi ý. Chọn bài, rồi bấm Giao ôn tập."
              : "Em đã làm lại hoặc bạn đã xử lý hết các câu."}</span></div>
          {pending.length > 0 && <>
            <div className="tv4-rec-tools">
              <label className="tv4-selectall"><input type="checkbox" checked={allChosen} onChange={() => setExcluded(allChosen ? new Set(pending.map(suggestionKey)) : new Set())} />
                {allChosen ? "Bỏ chọn tất cả" : "Chọn tất cả"} ({pending.length} câu)</label>
              <button type="button" className="tv4-link" onClick={() => void refresh()}>Cập nhật theo bài làm mới nhất</button>
            </div>
            <div className="tv4-sug-grid">{pending.map((item) => {
              const key = suggestionKey(item);
              return <SuggestionCard key={key} classId={classId ?? 0} item={item} checked={!excluded.has(key)} picked={swaps[key]}
                onToggle={() => toggle(key)} onSwap={(exerciseId) => setSwaps((old) => {
                  const next = { ...old };
                  if (exerciseId === null) delete next[key]; else next[key] = exerciseId;
                  return next;
                })} />;
            })}</div>
            <ReviewBar classId={classId ?? 0} chosen={chosen} swaps={swaps} busy={busy} onSubmit={submit} emptyText="Chọn ít nhất một câu để giao ôn tập" />
          </>}
          {deliveredCount > 0 && <p className="tv4-delivered-note"><span className="tv4-done">Đã giao ôn tập</span>
            {deliveredAssignments > 0 ? `Đã giao ${deliveredAssignments} bài ôn cho ${deliveredCount} câu sai.` : `${deliveredCount} câu sai đã được giao ôn.`} <Link className="tv4-link" to="/teacher/assignments">Xem ở Bài đã giao</Link></p>}
          {pending.length === 0 && deliveredCount === 0 && <p className="tv4-panel-empty">Chưa có đề xuất. Bấm Cập nhật ở trang Hỗ trợ nếu em vừa làm bài mới.</p>}
        </section>

        {lessons.length > 1 && <SupportLessonBars lessons={lessons} selected={lessonFilter} onSelect={setLessonFilter} />}

        <section className="tv4-panel" aria-label="Câu đang sai">
          <div className="tv4-panel-head"><h2>Câu đang sai</h2><span className="tv4-panel-note">Bấm vào một câu để xem em đã trả lời gì</span></div>
          <div className="tv4-wblocks">
            <WrongBlock kind="ASSESSMENT" items={list.filter((item) => item.context === "ASSESSMENT")} showLesson={lessons.length > 1} decided={decided} onOpen={(item) => setOpenKey(item.exerciseId)} />
            <WrongBlock kind="PRACTICE" items={list.filter((item) => item.context === "PRACTICE")} showLesson={lessons.length > 1} decided={decided} onOpen={(item) => setOpenKey(item.exerciseId)} />
          </div>
        </section>
      </>}
    {open && classId !== null && <AnswerDialog item={open} classId={classId} studentId={studentId} onClose={() => setOpenKey(null)} />}
    {dialog}
  </div>;
}
