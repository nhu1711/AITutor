import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, Clock, LifeBuoy } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { TeacherSkillHistory } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { dayMonth, hourMinute } from "../campus/dates";
import { LEVEL_LABEL, levelOf } from "../campus/skillMastery";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherPageHeader } from "../campus/TeacherPageHeader";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { AttemptDialog } from "./SupportEvidence";
import "./teacherSupport.css";
import "./teacherStudentProfile.css";

type Attempt = TeacherSkillHistory["practice"][number];
type Opened = { attempt: Attempt; title: string; kind: "Luyện tập" | "Kiểm tra" };

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Không tải được dữ liệu.");
const when = (value: string | null) => (value ? dayMonth(value) : "—");
const newestFirst = (a: string | null, b: string | null) => (b ?? "").localeCompare(a ?? "");

function AttemptButton({ attempt, label, onOpen }: { attempt: Attempt; label: string; onOpen: () => void }) {
  return <button type="button" className={`tv4-pf-attempt ${attempt.correct ? "is-ok" : "is-bad"}`} onClick={onOpen}
    aria-label={`Xem ${label} (${attempt.correct ? "đúng" : "sai"})`}>{attempt.correct ? "✓" : "✕"} {label}</button>;
}

/** One skill's own history: the result of each assessment (newest wins), the practice attempts, and each answer on tap. */
export function TeacherSkillHistoryPage() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const navigate = useNavigate();
  const location = useLocation();
  const { studentId: rawId = "" } = useParams();
  const studentId = Number(rawId);
  const [params] = useSearchParams();
  const skillCode = params.get("skill") ?? "";
  const [opened, setOpened] = useState<Opened | null>(null);
  const enabled = classId !== null && studentId > 0 && skillCode !== "";
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const student = roster.data?.find((item) => item.id === studentId);
  const ready = enabled && Boolean(student);
  const learning = useQuery({ queryKey: ["teacher", "student", studentId, "learning"], queryFn: () => teacherApi.studentLearning(studentId), enabled: ready });
  const history = useQuery({ queryKey: ["teacher", "student", studentId, "history", skillCode], queryFn: () => teacherApi.skillHistory(studentId, skillCode), enabled: ready });
  const content = useQuery({ queryKey: ["teacher", classId, "content"], queryFn: () => teacherApi.content(classId ?? 0), enabled });
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });

  const skill = learning.data?.skills.find((item) => item.skillCode === skillCode);
  const level = skill ? levelOf(skill) : "new";
  const wrong = useMemo(() => (errors.data ?? []).filter((item) => item.studentId === studentId && item.skillCode === skillCode), [errors.data, studentId, skillCode]);
  const sessions = useMemo(() => [...(history.data?.assessments ?? [])].sort((a, b) => newestFirst(a.completedAt, b.completedAt)), [history.data]);
  const practice = useMemo(() => {
    const titles = new Map((content.data ?? []).map((item) => [item.code, item.title]));
    const byExercise = new Map<string, Attempt[]>();
    for (const attempt of history.data?.practice ?? []) byExercise.set(attempt.exerciseCode, [...(byExercise.get(attempt.exerciseCode) ?? []), attempt]);
    return [...byExercise].map(([code, attempts]) => ({ code, title: titles.get(code) ?? code, attempts: attempts.sort((a, b) => newestFirst(a.submittedAt, b.submittedAt)) }))
      .sort((a, b) => newestFirst(a.attempts[0].submittedAt, b.attempts[0].submittedAt));
  }, [history.data, content.data]);

  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : `/teacher/students/${studentId}/learning`;
  const here = `${location.pathname}${location.search}`;
  const failed = roster.error ?? learning.error ?? history.error;
  const loading = roster.isLoading || learning.isLoading || history.isLoading;
  const practicePercent = skill?.practiceAttempts ? Math.round((skill.practiceCorrect / skill.practiceAttempts) * 100) : null;

  if (!campus) return null;
  return <div className="tv4-support tv4-profile">
    <button type="button" className="tv4-back tv4-back--solo" onClick={() => navigate(backPath)}><ChevronLeft aria-hidden="true" size={18} />Quay lại</button>
    <TeacherPageHeader tag="LỊCH SỬ KỸ NĂNG" title={stripSkillCode(skill?.skillName ?? (skillCode || "Kỹ năng"))} seed={studentId}
      count={student?.fullName}
      action={wrong.length > 0 ? <Link className="tv4-btn" to={`/teacher/errors/students/${studentId}?lesson=${wrong[0].lessonId}`} state={{ from: here }}><LifeBuoy aria-hidden="true" size={17} />Xem {wrong.length} câu đang sai</Link> : undefined} />
    {failed ? <p className="tv4-notice" role="alert">{errorText(failed)}</p>
      : !student && !roster.isLoading ? <p className="tv4-notice" role="alert">Không tìm thấy học sinh trong lớp này.</p>
      : loading ? <p className="tv4-notice">Đang tải lịch sử…</p>
      : <>
        <section className="tv4-pf-stats" aria-label="Tóm tắt kỹ năng">
          <div className="tv4-pf-stat"><span>Mức thành thạo</span><b><i className={`tv4-mastery tv4-mastery--${level}`}>{LEVEL_LABEL[level]}</i></b><em>Theo bài kiểm tra gần nhất</em></div>
          <div className="tv4-pf-stat"><span>Kiểm tra gần nhất</span>
            <b>{skill?.latestAssessmentCorrect != null && skill.latestAssessmentTotal != null ? <>{skill.latestAssessmentCorrect}<small>/{skill.latestAssessmentTotal}</small></> : "–"}</b>
            <em>{skill?.latestAssessedAt ? `ngày ${dayMonth(skill.latestAssessedAt)}` : "Chưa có bài kiểm tra"}</em></div>
          <div className="tv4-pf-stat"><span>Luyện tập làm đúng</span><b>{practicePercent === null ? "–" : `${practicePercent}%`}</b><em>{skill?.practiceCorrect ?? 0}/{skill?.practiceAttempts ?? 0} lượt</em></div>
          <div className={`tv4-pf-stat ${wrong.length ? "is-alert" : "is-ok"}`}><span>Câu đang sai</span><b>{wrong.length}</b><em>{wrong.length ? "Lần làm gần nhất còn sai" : "Không còn câu nào sai"}</em></div>
        </section>

        <section className="tv4-panel" aria-label="Các lần kiểm tra">
          <div className="tv4-panel-head"><h2>Các lần kiểm tra</h2><span className="tv4-panel-note">Mức thành thạo lấy theo lần kiểm tra gần nhất</span></div>
          {sessions.length === 0 ? <p className="tv4-panel-empty">Chưa có bài kiểm tra hoàn tất cho kỹ năng này.</p>
            : <ul className="tv4-pf-sessions">{sessions.map((session, index) => {
              const previous = sessions[index + 1];
              const change = previous && session.totalCount && previous.totalCount ? session.correctCount / session.totalCount - previous.correctCount / previous.totalCount : null;
              const attempts = [...session.attempts].sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
              return <li key={session.sessionId}>
                <div className="tv4-pf-session-head">
                  <b>{index === 0 ? "Gần nhất" : `Lần ${sessions.length - index}`}</b>
                  <span>{when(session.completedAt)}</span>
                  <strong>{session.correctCount}/{session.totalCount} câu đúng</strong>
                  {change !== null && previous && <span className={`tv4-trend ${change > 0 ? "is-up" : change < 0 ? "is-down" : ""}`}>
                    {change > 0 ? "▲ Tăng" : change < 0 ? "▼ Giảm" : "= Bằng"} so với lần trước ({previous.correctCount}/{previous.totalCount})</span>}
                </div>
                <div className="tv4-pf-attempts">{attempts.map((attempt, number) => <AttemptButton key={attempt.attemptId} attempt={attempt} label={`Câu ${number + 1}`}
                  onOpen={() => setOpened({ attempt, title: `Câu ${number + 1} của bài kiểm tra`, kind: "Kiểm tra" })} />)}</div>
              </li>;
            })}</ul>}
        </section>

        <section className="tv4-panel" aria-label="Luyện tập">
          <div className="tv4-panel-head"><h2>Luyện tập</h2><span className="tv4-panel-note">Luyện tập không làm đổi mức thành thạo</span></div>
          {practice.length === 0 ? <p className="tv4-panel-empty">Chưa luyện tập kỹ năng này.</p>
            : <ul className="tv4-pf-practice-list">{practice.map((group) => <li key={group.code}>
              <div className="tv4-pf-ex"><b>{group.title}</b><span className="tv4-chip tv4-chip--code">{group.code}</span><small>{group.attempts.length} lượt</small></div>
              <div className="tv4-pf-attempts">{group.attempts.map((attempt) => <AttemptButton key={attempt.attemptId} attempt={attempt} label={when(attempt.submittedAt)}
                onOpen={() => setOpened({ attempt, title: group.title, kind: "Luyện tập" })} />)}</div>
            </li>)}</ul>}
        </section>
      </>}
    {opened && classId !== null && <AttemptDialog title={opened.title} note={opened.attempt.correct ? "Trả lời đúng" : "Trả lời chưa đúng"} tone={opened.attempt.correct ? "ok" : "bad"}
      classId={classId} studentId={studentId} attemptId={opened.attempt.attemptId} onClose={() => setOpened(null)}
      chips={<>
        <span className="tv4-chip">{opened.kind}</span>
        {opened.attempt.submittedAt && <span className="tv4-chip"><Clock aria-hidden="true" size={13} />{dayMonth(opened.attempt.submittedAt)} · {hourMinute(opened.attempt.submittedAt)}</span>}
        <span className="tv4-chip">Lượt {opened.attempt.attemptNumber}</span>
        <span className="tv4-chip tv4-chip--code">{opened.attempt.exerciseCode}</span>
        {opened.attempt.hintCount > 0 && <span className="tv4-chip">{opened.attempt.hintCount} gợi ý</span>}
      </>} />}
  </div>;
}
