import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, Check, ClipboardCheck, GraduationCap, RotateCcw, X } from "lucide-react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { TeacherQuestionPreview } from "./TeacherQuestionPreview";
import { teacherApi } from "../api/teacherApi";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { stripSkillCode } from "../campus/TeacherVisuals";
import { formatMasteryLabel } from "../../learning/domain/mastery";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import type { TeacherSkillHistory } from "../../../types/teacher";
import teacherCat from "../campus/assets/03-meo-vang.svg";
import "./teacherStudentLearningPage.css";

type Attempt = TeacherSkillHistory["practice"][number] & { sortContext: "PRACTICE" | "ASSESSMENT"; skillCode: string };

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts.length > 1 ? parts.at(-2)?.[0] : "") + (parts.at(-1)?.[0] ?? "?"))
    .toLocaleUpperCase("vi-VN");
}

function when(value: string | null) {
  if (!value) return "Thời gian chưa ghi nhận";
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function masteryLabel(level: string) {
  return ["NOT_STARTED", "DEVELOPING", "NEARLY_MASTERED", "MASTERED"].includes(level)
    ? formatMasteryLabel(level as "NOT_STARTED" | "DEVELOPING" | "NEARLY_MASTERED" | "MASTERED")
    : level;
}

function skillStatusLabel(skill: { masteryLevel: string; completedAssessments: number; practiceAttempts: number }) {
  if (skill.completedAssessments === 0 && skill.practiceAttempts > 0) return "Chưa có bài kiểm tra hoàn tất";
  return masteryLabel(skill.masteryLevel);
}

function AttemptReview({ classroomId, studentId, attempt, title }: {
  classroomId: number; studentId: number; attempt: Attempt; title: string;
}) {
  const [open, setOpen] = useState(false);
  const review = useQuery({
    queryKey: ["teacher", "attempt-review", classroomId, studentId, attempt.attemptId],
    queryFn: () => teacherApi.attemptReview(classroomId, studentId, attempt.attemptId),
    enabled: open,
  });
  return <details className="tc-learning-attempt" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary><span className={`tc-learning-attempt-result${attempt.correct ? " is-correct" : " is-wrong"}`}>{attempt.correct ? <Check aria-hidden="true" size={15}/> : <X aria-hidden="true" size={15}/>}</span>
      <span className="tc-learning-attempt-copy"><strong>{title} · {attempt.sortContext === "ASSESSMENT" ? "kiểm tra" : "luyện tập"} · lượt {attempt.attemptNumber}</strong><small>{attempt.correct ? "Trả lời đúng" : "Có câu trả lời chưa đúng"} · {when(attempt.submittedAt)}</small></span>
      <span className="tc-learning-attempt-meta">{attempt.hintCount} gợi ý · {attempt.aiSupportCount} hỗ trợ AI</span>
    </summary>
    {open && <div className="tc-learning-attempt-body">{review.isLoading ? <p role="status">Đang mở nội dung câu hỏi…</p>
      : review.error ? <p role="alert">Không tải được nội dung lượt làm này. Hãy thử đóng rồi mở lại.</p>
        : review.data ? <TeacherQuestionPreview title={review.data.exerciseTitle} question={review.data.question} answer={review.data.answer} correctAnswer={review.data.correctAnswer} correct={review.data.correct} hints={review.data.hints}/>
          : null}</div>}
  </details>;
}

export function TeacherStudentEvidencePage() {
  const campus = useTeacherCampus();
  const location = useLocation();
  const navigate = useNavigate();
  const { studentId: rawId = "" } = useParams();
  const studentId = Number(rawId);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSkill = searchParams.get("skill") ?? "";
  const requestedTopic = searchParams.get("topic") ?? "";
  const [activity, setActivity] = useState<"ALL" | "PRACTICE" | "ASSESSMENT">("ALL");
  const [dateRange, setDateRange] = useState<"ALL" | "30" | "7">("ALL");
  const [profileTab, setProfileTab] = useState<"PROFILE" | "RESULTS" | "PROGRESS">(
    selectedSkill ? "RESULTS" : "PROFILE",
  );
  const classId = campus?.classId ?? null;
  const teacher = useQuery({ queryKey: ["teacher", "account"], queryFn: teacherApi.account });
  const roster = useQuery({
    queryKey: ["teacher", "class", classId, "students"],
    queryFn: () => teacherApi.students(classId ?? 0),
    enabled: classId !== null,
  });
  const student = roster.data?.find((item) => item.id === studentId);
  const profile = useQuery({
    queryKey: ["teacher", "student", studentId, "learning"],
    queryFn: () => teacherApi.studentLearning(studentId),
    enabled: studentId > 0 && Boolean(student),
  });
  const content = useQuery({
    queryKey: ["teacher", classId, "content"],
    queryFn: () => teacherApi.content(classId ?? 0),
    enabled: classId !== null,
  });
  const skills = useMemo(() => profile.data?.skills ?? [], [profile.data?.skills]);
  const chosen = selectedSkill ? skills.find((item) => item.skillCode === selectedSkill) : undefined;
  const contentByCode = useMemo(() => new Map((content.data ?? []).map((item) => [item.code, item])), [content.data]);
  const topicBySkill = useMemo(() => new Map(skills.map((item) => {
    const topic = content.data?.find((entry) => entry.skillCode === item.skillCode)?.topicName;
    return [item.skillCode, topic || "Chưa phân chủ đề"] as const;
  })), [skills, content.data]);
  const topics = useMemo(() => [...new Set(topicBySkill.values())].sort((a, b) => a.localeCompare(b, "vi-VN")), [topicBySkill]);
  const activeTopic = selectedSkill ? topicBySkill.get(selectedSkill) ?? requestedTopic : requestedTopic;
  const topicSkills = useMemo(() => skills.filter((item) => (!activeTopic || topicBySkill.get(item.skillCode) === activeTopic)
    && (!selectedSkill || item.skillCode === selectedSkill)), [skills, topicBySkill, activeTopic, selectedSkill]);
  const historyQueries = useQueries({ queries: topicSkills.map((item) => ({
    queryKey: ["teacher", "student", studentId, "history", item.skillCode],
    queryFn: () => teacherApi.skillHistory(studentId, item.skillCode),
    enabled: Boolean(student) && studentId > 0 && content.isSuccess,
  })) });
  const attempts = useMemo(() => {
    const rows: Attempt[] = historyQueries.flatMap((query, index) => {
      const result = query.data;
      if (!result) return [];
      const skillCode = topicSkills[index].skillCode;
      return [
        ...result.practice.map((item) => ({ ...item, sortContext: "PRACTICE" as const, skillCode })),
        ...result.assessments.flatMap((session) => session.attempts.map((item) => ({ ...item, sortContext: "ASSESSMENT" as const, skillCode }))),
      ];
    });
    const cutoff = dateRange === "ALL" ? null : Date.now() - Number(dateRange) * 86_400_000;
    return rows.filter((item) => (activity === "ALL" || item.sortContext === activity)
      && (!cutoff || (item.submittedAt !== null && new Date(item.submittedAt).getTime() >= cutoff)))
      .sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));
  }, [historyQueries, topicSkills, activity, dateRange]);
  const historyLoading = content.isLoading || historyQueries.some((query) => query.isLoading);
  const historyError = historyQueries.some((query) => query.error);
  const completionCount = attempts.filter((item) => item.correct).length;
  const groupedResults = useMemo(() => {
    const allowed = new Set(attempts.map((item) => item.attemptId));
    const result: { key: string; skillCode: string; title: string; kind: string; correct: number; total: number; date: string | null; attempts: Attempt[] }[] = [];
    historyQueries.forEach((query, index) => {
      const data = query.data;
      if (!data) return;
      const skillCode = topicSkills[index].skillCode;
      const practiceGroups = new Map<string, Attempt[]>();
      for (const item of data.practice) {
        if (!allowed.has(item.attemptId)) continue;
        const group = practiceGroups.get(item.exerciseCode) ?? [];
        group.push({ ...item, sortContext: "PRACTICE", skillCode });
        practiceGroups.set(item.exerciseCode, group);
      }
      for (const [code, group] of practiceGroups) {
        group.sort((a, b) => (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));
        result.push({ key: `${skillCode}-${code}`, skillCode, title: contentByCode.get(code)?.title ?? "Bài luyện tập", kind: "Luyện tập", correct: group.filter((item) => item.correct).length, total: group.length, date: group[0].submittedAt, attempts: group });
      }
      for (const session of data.assessments) {
        const sessionAttempts: Attempt[] = session.attempts.filter((item) => allowed.has(item.attemptId)).map((item) => ({ ...item, sortContext: "ASSESSMENT", skillCode }));
        if (!sessionAttempts.length) continue;
        const skillName = skills.find((item) => item.skillCode === skillCode)?.skillName ?? "";
        result.push({ key: `assessment-${session.sessionId}`, skillCode, title: `Kiểm tra ${stripSkillCode(skillName).toLocaleLowerCase("vi-VN")}`, kind: "Kiểm tra", correct: session.correctCount, total: session.totalCount, date: session.completedAt, attempts: sessionAttempts });
      }
    });
    return result.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  }, [attempts, historyQueries, topicSkills, contentByCode, skills]);
  const practicedCount = topicSkills.filter((item) => item.practiceAttempts > 0).length;
  const assessedCount = topicSkills.filter((item) => item.completedAssessments > 0).length;
  const levelCounts = ["MASTERED", "NEARLY_MASTERED", "DEVELOPING", "NOT_STARTED"].map((level) => topicSkills.filter((item) => item.masteryLevel === level).length);
  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/students";

  return <main className="tc-learning-page">
    <button type="button" className="tc-learning-back" onClick={() => navigate(backPath)}><ArrowLeft aria-hidden="true" size={18}/>Quay lại</button>
    <header className="tc-learning-hero"><div className="tc-learning-avatar" aria-label={`Học sinh ${student ? student.fullName : ""}`}>{student ? initials(student.fullName) : <img src={teacherCat} alt=""/>}</div><div className="tc-learning-hero-copy"><span><GraduationCap aria-hidden="true" size={16}/> Hồ sơ học tập</span><h2>{student?.fullName ?? (roster.isLoading ? "Đang tải học sinh…" : "Không tìm thấy học sinh")}</h2>{student && <p>{campus?.classes.find((item) => item.id === classId)?.name ?? "Lớp đang chọn"}</p>}</div></header>
    {roster.error && <p role="alert">Không tải được danh sách lớp.</p>}
    {profile.isLoading && <p role="status">Đang tổng hợp tiến độ học tập…</p>}
    {profile.error && <p role="alert">Không tải được hồ sơ học tập.</p>}
      {content.error && <p role="alert">Không tải được danh sách bài học để nhóm lịch sử theo chủ đề.</p>}
    {profile.data && <>
      <nav className="tc-learning-tabs" aria-label="Nội dung hồ sơ học sinh">
        <button type="button" className={profileTab === "PROFILE" ? "is-active" : ""} aria-current={profileTab === "PROFILE" ? "page" : undefined} onClick={() => setProfileTab("PROFILE")}><GraduationCap aria-hidden="true" size={18}/>Thông tin học sinh</button>
        <button type="button" className={profileTab === "RESULTS" ? "is-active" : ""} aria-current={profileTab === "RESULTS" ? "page" : undefined} onClick={() => setProfileTab("RESULTS")}><ClipboardCheck aria-hidden="true" size={18}/>Kết quả bài làm</button>
        <button type="button" className={profileTab === "PROGRESS" ? "is-active" : ""} aria-current={profileTab === "PROGRESS" ? "page" : undefined} onClick={() => setProfileTab("PROGRESS")}><BookOpen aria-hidden="true" size={18}/>Tiến độ học tập</button>
      </nav>
      {profileTab === "PROFILE" && <section className="tc-learning-personal card teacher-panel"><h3>Thông tin cá nhân</h3><div className="tc-profile-person"><span className="tc-profile-avatar"><CatemyAvatarSvg aria-hidden="true"/></span><div><strong>{student?.fullName}</strong><small>Tài khoản học sinh</small></div></div><div className="tc-learning-personal-grid"><div><span>Lớp</span><strong>{campus?.classes.find((item) => item.id === classId)?.name}</strong></div><div><span>Giáo viên</span><strong>{teacher.isLoading ? "Đang tải…" : teacher.data?.fullName || "Chưa có thông tin"}</strong></div></div></section>}
      {profileTab !== "PROFILE" && <>
      <section className="tc-learning-filter card teacher-panel">
        <h3>{profileTab === "RESULTS" ? "Kết quả bài làm" : "Tiến độ học tập"}</h3>
        <p className="tc-profile-scope">Phạm vi đang xem: Lớp 1 · Toán{activeTopic ? ` · ${activeTopic}` : ""}</p>
        <label>Chủ đề<select aria-label="Lọc hồ sơ theo chủ đề" value={activeTopic} onChange={(event) => setSearchParams(event.target.value ? { topic: event.target.value } : {}, { state: location.state })}>
          <option value="">Tất cả chủ đề</option>
          {topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
        </select></label>
        <label>Kỹ năng<select aria-label="Lọc hồ sơ theo kỹ năng" value={selectedSkill || "ALL"} onChange={(event) => setSearchParams({ topic: activeTopic, ...(event.target.value === "ALL" ? {} : { skill: event.target.value }) }, { state: location.state })}>
          <option value="ALL">Tất cả kỹ năng trong chủ đề</option>
          {skills.filter((item) => !activeTopic || topicBySkill.get(item.skillCode) === activeTopic).map((item) => <option key={item.skillCode} value={item.skillCode}>{stripSkillCode(item.skillName)}</option>)}
        </select></label>
        {profileTab === "RESULTS" && <><label>Loại hoạt động<select aria-label="Lọc lịch sử theo loại hoạt động" value={activity} onChange={(event) => setActivity(event.target.value as typeof activity)}><option value="ALL">Tất cả</option><option value="PRACTICE">Luyện tập</option><option value="ASSESSMENT">Kiểm tra</option></select></label>
        <label>Thời gian<select aria-label="Lọc lịch sử theo thời gian" value={dateRange} onChange={(event) => setDateRange(event.target.value as typeof dateRange)}><option value="ALL">Toàn bộ thời gian</option><option value="30">30 ngày gần đây</option><option value="7">7 ngày gần đây</option></select></label></>}
      </section>
      {profileTab === "PROGRESS" && <section className="tc-progress-overview"><div><h3>Tiến độ hoàn thành</h3><p>Đã luyện tập <strong>{practicedCount}/{topicSkills.length} kỹ năng</strong></p><progress max={topicSkills.length || 1} value={practicedCount}/><p>Có kết quả kiểm tra <strong>{assessedCount}/{topicSkills.length} kỹ năng</strong></p><progress max={topicSkills.length || 1} value={assessedCount}/></div><div><h3>Phân bố mức ghi nhận theo kỹ năng</h3><div className="tc-progress-levels">{["Đã thành thạo", "Gần thành thạo", "Đang phát triển", "Chưa đủ dữ liệu"].map((label, index) => <span key={label}>{label} <strong>{levelCounts[index]}</strong></span>)}</div></div></section>}
      {profileTab === "PROGRESS" && topicSkills.length > 0 && <section className="tc-learning-skill card teacher-panel">
        <div className="tc-learning-skill-head"><div><span>{activeTopic}</span><h3>{chosen ? stripSkillCode(chosen.skillName) : `${topicSkills.length} kỹ năng trong chủ đề`}</h3></div>{chosen && <strong className={`teacher-mastery-pill teacher-mastery-pill--${chosen.masteryLevel.toLowerCase()}`}>{skillStatusLabel(chosen)}</strong>}</div>
        <div className="tc-learning-skill-stats"><div><span>Lượt luyện tập</span><strong>{topicSkills.reduce((sum, item) => sum + item.practiceCorrect, 0)}/{topicSkills.reduce((sum, item) => sum + item.practiceAttempts, 0)} đúng</strong></div><div><span>Bài kiểm tra</span><strong>{topicSkills.reduce((sum, item) => sum + item.completedAssessments, 0)} lượt</strong></div><div><span>Gợi ý đã xem</span><strong>{topicSkills.reduce((sum, item) => sum + item.practiceHintUses, 0)} lượt</strong></div></div>
        {chosen ? <p className="tc-learning-explanation">{chosen.completedAssessments === 0 && chosen.practiceAttempts > 0
          ? `Đã luyện ${chosen.practiceAttempts} lượt. Mức thành thạo được xác định sau bài kiểm tra hoàn tất.`
          : chosen.explanation}</p> : <div className="tc-profile-topics">{(activeTopic ? [activeTopic] : topics).map((topic) => { const items = topicSkills.filter((item) => topicBySkill.get(item.skillCode) === topic); return <details key={topic}><summary><strong>{topic}</strong><small>{items.length} bài · {items.filter((item) => item.practiceAttempts > 0).length} đã luyện · {items.filter((item) => item.completedAssessments > 0).length} kiểm tra</small></summary><div className="tc-learning-topic-skills">{items.map((item) => <span key={item.skillCode}>{stripSkillCode(item.skillName)}<strong className={`teacher-mastery-pill teacher-mastery-pill--${item.masteryLevel.toLowerCase()}`}>{skillStatusLabel(item)}</strong></span>)}</div></details>; })}</div>}
      </section>}
      {profileTab === "RESULTS" && <section className="tc-learning-history card teacher-panel"><div className="tc-learning-history-heading"><div><h3><RotateCcw aria-hidden="true" size={19}/>Quá trình làm bài</h3><p>{activeTopic || "Chưa có chủ đề học tập"}</p></div><span>{completionCount}/{attempts.length} lượt đúng</span></div>
        {historyLoading ? <p role="status">Đang tải các lượt làm…</p> : historyError ? <p role="alert">Không tải được lịch sử kỹ năng.</p> : groupedResults.length ? <div className="tc-learning-attempts">{groupedResults.map((group) => <details className="tc-profile-result" key={group.key}><summary><small>Lớp 1 · Toán · {topicBySkill.get(group.skillCode)}</small><strong>{stripSkillCode(skills.find((item) => item.skillCode === group.skillCode)?.skillName ?? "Bài học")}</strong><span>{group.title} <em>{group.kind}</em></span><progress max={group.total || 1} value={group.correct}/><span>{group.correct}/{group.total} đúng · {when(group.date)}</span></summary><div className="tc-profile-result-detail">{group.attempts.map((attempt, index) => <AttemptReview key={attempt.attemptId} classroomId={classId ?? 0} studentId={studentId} attempt={attempt} title={group.kind === "Kiểm tra" ? `Câu ${index + 1}` : group.title}/>)}</div></details>)}</div> : <div className="tc-learning-empty"><img src={teacherCat} alt=""/><p>{topicSkills.length ? "Chưa có lượt làm phù hợp với bộ lọc này." : "Chưa có kỹ năng hoặc bài làm thuộc chủ đề này."}</p></div>}
      </section>}
      </>}
    </>}
  </main>;
}
