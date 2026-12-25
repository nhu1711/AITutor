import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, ClipboardCheck, Sparkles, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { TeacherProgressFilters, TeacherSkillMastery, TeacherStudentProgress } from "../../../types/teacher";
import { teacherApi } from "../api/teacherApi";
import { studentsNeedingSupport } from "../campus/currentErrors";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { stripSkillCode } from "../campus/TeacherVisuals";
import "./teacherReportsPage.css";

const message = (error: unknown) => (error instanceof Error ? error.message : "Không thể tải dữ liệu.");

function localDateBoundary(value: string, addDays = 0) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}

type Status = "attention" | "behind" | "progress" | "mastered" | "unassessed";
const STATUS: Record<Status, { label: string; order: number }> = {
  attention: { label: "Cần hỗ trợ", order: 0 },
  behind: { label: "Chậm bài", order: 1 },
  progress: { label: "Đang tiến bộ", order: 2 },
  unassessed: { label: "Chưa kiểm tra", order: 3 },
  mastered: { label: "Thành thạo", order: 4 },
};

/** "Cần hỗ trợ" means the same as on the support page: the student still has a wrong question at their latest attempt. */
function statusOf(student: TeacherStudentProgress, needSupport: Set<number>): Status {
  if (needSupport.has(student.studentId)) return "attention";
  // A student who finished under half of a real workload is behind, whatever the few results look like.
  if (student.assignedWork >= 4 && student.completedWork / student.assignedWork < 0.5) return "behind";
  if (student.assessedSkills === 0) return "unassessed";
  return student.masteredSkills >= student.assessedSkills ? "mastered" : "progress";
}

function SkillBar({ skill }: { skill: TeacherSkillMastery }) {
  const parts = [
    { key: "mastered", label: "Thành thạo", value: skill.mastered },
    { key: "nearly", label: "Gần thành thạo", value: skill.nearlyMastered },
    { key: "developing", label: "Đang phát triển", value: skill.developing },
    { key: "none", label: "Chưa kiểm tra", value: skill.notStarted },
  ];
  const description = parts.map((part) => `${part.label}: ${part.value}`).join(", ");
  return <span className="tv4-skillbar" role="img" aria-label={`${stripSkillCode(skill.skillName)}. ${description}`} title={description}>
    {parts.map((part) => part.value > 0 && <i key={part.key} className={`is-${part.key}`} style={{ flexGrow: part.value }} />)}
  </span>;
}

/** Báo cáo: how the class is doing → which skills are weak → which students need a look (tap a skill to focus the list). */
export function TeacherReportsPage() {
  const campus = useTeacherCampus();
  const location = useLocation();
  const classId = campus?.classId ?? null;
  const enabled = Boolean(campus && !campus.pendingApproval && classId !== null);
  const [skillCode, setSkillCode] = useState("");
  const [activity, setActivity] = useState<TeacherProgressFilters["activity"]>();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [showAllSkills, setShowAllSkills] = useState(false);
  const invalidPeriod = Boolean(from && to && from > to);
  const filters = useMemo<TeacherProgressFilters>(() => ({
    ...(skillCode ? { skillCode } : {}), ...(activity ? { activity } : {}),
    ...(from ? { from: localDateBoundary(from) } : {}), ...(to ? { to: localDateBoundary(to, 1) } : {}),
  }), [skillCode, activity, from, to]);

  const progress = useQuery({
    queryKey: ["teacher", "class-progress", classId, filters], queryFn: () => teacherApi.classProgress(classId ?? 0, filters),
    enabled: enabled && !invalidPeriod,
  });
  const skills = useQuery({ queryKey: ["teacher", "skill-mastery", classId], queryFn: () => teacherApi.skillMastery(classId ?? 0), enabled });
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const needSupport = useMemo(() => studentsNeedingSupport(errors.data ?? []), [errors.data]);

  const students = useMemo(() => [...(progress.data?.students ?? [])].sort((a, b) =>
    STATUS[statusOf(a, needSupport)].order - STATUS[statusOf(b, needSupport)].order || a.fullName.localeCompare(b.fullName, "vi")), [progress.data?.students, needSupport]);
  const summary = useMemo(() => {
    const all = progress.data?.students ?? [];
    const accuracy = all.map((item) => item.assessmentAccuracyPercent).filter((value): value is number => value !== null);
    return {
      // Adding up "bài giao" across students says little (every student gets the same assignment); count the students who have handed in everything instead.
      handedInAll: all.filter((item) => item.assignedWork > 0 && item.completedWork >= item.assignedWork).length,
      withWork: all.filter((item) => item.assignedWork > 0).length,
      accuracy: accuracy.length ? Math.round(accuracy.reduce((sum, value) => sum + value, 0) / accuracy.length) : null,
      mastered: all.filter((item) => statusOf(item, needSupport) === "mastered").length,
      attention: all.filter((item) => statusOf(item, needSupport) === "attention").length,
    };
  }, [progress.data?.students, needSupport]);
  const weakSkills = useMemo(() => (skills.data ?? [])
    .filter((item) => item.totalStudents > item.notStarted)
    .sort((a, b) => (a.mastered + a.nearlyMastered) / a.totalStudents - (b.mastered + b.nearlyMastered) / b.totalStudents), [skills.data]);
  const unassessedSkills = (skills.data ?? []).length - weakSkills.length;
  const chosenSkill = skills.data?.find((item) => item.skillCode === skillCode);

  if (!campus) return null;
  if (campus.pendingApproval) return <section className="card teacher-panel tc-empty" role="alert"><h2>Tài khoản giáo viên đang chờ phê duyệt</h2></section>;
  if (classId === null) return <section className="card teacher-panel tc-empty"><h2>Bạn chưa có lớp học nào</h2><Link className="tv4-btn" to="/teacher/classes">Tạo lớp</Link></section>;

  return <div className="tv4-reports">
    <TeacherPageHeader tag="BÁO CÁO LỚP HỌC" title="Tiến độ của lớp" seed={4} count={progress.data ? `${progress.data.students.length} học sinh` : undefined} />

    <details className="tv4-filters">
      <summary>Bộ lọc{(skillCode || activity || from || to) && <b>đang bật</b>}</summary>
      <div className="tv4-filter-fields">
        <label>Kỹ năng
          <select aria-label="Lọc tiến độ theo kỹ năng" value={skillCode} onChange={(event) => setSkillCode(event.target.value)}>
            <option value="">Tất cả kỹ năng</option>
            {(skills.data ?? []).map((item) => <option key={item.skillCode} value={item.skillCode}>{stripSkillCode(item.skillName)}</option>)}
          </select></label>
        <label>Hoạt động
          <select aria-label="Lọc tiến độ theo hoạt động" value={activity ?? ""} onChange={(event) => setActivity(event.target.value === "" ? undefined : event.target.value as TeacherProgressFilters["activity"])}>
            <option value="">Tất cả hoạt động</option><option value="PRACTICE">Luyện tập</option><option value="ASSESSMENT">Kiểm tra</option>
          </select></label>
        <label>Từ ngày<input aria-label="Lọc tiến độ từ ngày" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Đến ngày<input aria-label="Lọc tiến độ đến ngày" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      <p className="tv4-hint">Bài giao lọc theo ngày giao, kiểm tra lọc theo ngày hoàn tất. Mức thành thạo luôn là mức hiện tại.</p>
    </details>
    {invalidPeriod && <p className="tv4-alert" role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}

    {progress.isLoading ? <p className="tv4-alert">Đang tải…</p>
      : progress.error ? <p className="tv4-alert" role="alert">{message(progress.error)}</p>
      : !progress.data?.students.length ? <section className="tv4-empty"><TeacherCat seed={2} className="tv4-cat tv4-cat--lg" /><h2>Lớp chưa có học sinh</h2></section>
      : <>
        <div className="tv4-tiles" aria-label="Tóm tắt tiến độ lớp">
          <div className="tv4-tile"><ClipboardCheck aria-hidden="true" size={22} /><strong>{summary.handedInAll}/{summary.withWork}</strong><span>Em nộp đủ bài được giao</span></div>
          <div className="tv4-tile"><Sparkles aria-hidden="true" size={22} /><strong>{summary.accuracy === null ? "—" : `${summary.accuracy}%`}</strong><span>Kiểm tra đúng trung bình</span></div>
          <div className="tv4-tile"><Award aria-hidden="true" size={22} /><strong>{summary.mastered}</strong><span>Em thành thạo</span></div>
          <Link className="tv4-tile tv4-tile--alert" to="/teacher/errors"><TeacherCat seed={7} className="tv4-cat" /><strong>{summary.attention}</strong><span>Em cần hỗ trợ</span></Link>
        </div>

        <section className="tv4-skills">
          <h2>Kỹ năng cả lớp đang yếu</h2>
          {skills.error ? <p role="alert">{message(skills.error)}</p>
            : !weakSkills.length ? <p>Chưa có kết quả kiểm tra nào để so sánh các kỹ năng.</p>
            : <>
              <ul>{(showAllSkills ? weakSkills : weakSkills.slice(0, 6)).map((item) => <li key={item.skillCode}>
                <button type="button" aria-pressed={skillCode === item.skillCode} onClick={() => setSkillCode(skillCode === item.skillCode ? "" : item.skillCode)}>
                  <span className="tv4-skill-name">{stripSkillCode(item.skillName)}</span>
                  <SkillBar skill={item} />
                  <span className="tv4-skill-count">{item.mastered}/{item.totalStudents} thành thạo</span>
                </button></li>)}</ul>
              <div className="tv4-legend" aria-hidden="true"><i className="is-mastered" />Thành thạo<i className="is-nearly" />Gần thành thạo<i className="is-developing" />Đang phát triển<i className="is-none" />Chưa kiểm tra</div>
              {weakSkills.length > 6 && <button type="button" className="tv4-link" onClick={() => setShowAllSkills((value) => !value)}>{showAllSkills ? "Thu gọn" : `Xem tất cả ${weakSkills.length} kỹ năng`}</button>}
              {unassessedSkills > 0 && <p className="tv4-hint">{unassessedSkills} kỹ năng chưa có học sinh nào làm kiểm tra.</p>}
            </>}
        </section>

        <section className="tv4-students-block">
          <div className="tv4-block-head"><h2>Học sinh</h2>
            {chosenSkill && <button type="button" className="tv4-focus" onClick={() => setSkillCode("")}>{stripSkillCode(chosenSkill.skillName)}<X aria-hidden="true" size={15} /></button>}</div>
          <ul className="tv4-report-grid">{students.map((student) => {
            const status = statusOf(student, needSupport);
            return <li key={student.studentId}>
              <Link className={`tv4-report-card is-${status}`} to={`/teacher/students/${student.studentId}/learning`} state={{ from: `${location.pathname}${location.search}` }}>
                <span className="tv4-report-top"><TeacherCat seed={student.studentId} className="tv4-cat" /><span className="tv4-report-name">{student.fullName}</span></span>
                <span className="tv4-status">{STATUS[status].label}</span>
                <span className="tv4-report-facts">
                  <span><ClipboardCheck aria-hidden="true" size={15} />Nộp {student.completedWork}/{student.assignedWork} bài giao</span>
                  <span><Award aria-hidden="true" size={15} />{student.masteredSkills} thành thạo</span>
                  <span><Sparkles aria-hidden="true" size={15} />{student.assessmentAccuracyPercent === null ? "—" : `${student.assessmentAccuracyPercent}% kiểm tra`}</span>
                </span>
              </Link>
            </li>;
          })}</ul>
        </section>
      </>}
  </div>;
}
