import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, LifeBuoy } from "lucide-react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { buildSkillRows } from "../campus/skillMastery";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { TeacherPageHeader } from "../campus/TeacherPageHeader";
import { StudentSkillOverview } from "./StudentSkillOverview";
import { StudentResultsPage } from "./TeacherStudentProfileContent";
import { TeacherSkillHistoryPage } from "./TeacherSkillHistoryPage";
import "../../student-profile/studentProfileV4.css";
import "./teacherSupport.css";
import "./teacherStudentProfile.css";
import "./teacherStudentProfileLayout.css";

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Không tải được dữ liệu.");

/** Hồ sơ học sinh: mastery per skill next to the questions that are wrong now, plus the full list of attempts. */
function StudentProfile() {
  const campus = useTeacherCampus();
  const classId = campus?.classId ?? null;
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { studentId: rawId = "" } = useParams();
  const studentId = Number(rawId);
  const tab = params.get("tab") === "results" ? "results" : "overview";
  const enabled = classId !== null && studentId > 0;
  const roster = useQuery({ queryKey: ["teacher", "class", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled });
  const student = roster.data?.find((item) => item.id === studentId);
  const learning = useQuery({ queryKey: ["teacher", "student", studentId, "learning"], queryFn: () => teacherApi.studentLearning(studentId), enabled: enabled && Boolean(student) });
  const content = useQuery({ queryKey: ["teacher", classId, "content"], queryFn: () => teacherApi.content(classId ?? 0), enabled });
  const errors = useQuery({ queryKey: ["teacher", "current-errors", classId], queryFn: () => teacherApi.currentErrors(classId ?? 0), enabled });
  const studentErrors = useMemo(() => (errors.data ?? []).filter((item) => item.studentId === studentId), [errors.data, studentId]);
  const rows = useMemo(() => buildSkillRows(learning.data?.skills ?? [], content.data ?? [], studentErrors), [learning.data, content.data, studentErrors]);

  const from = (location.state as { from?: unknown } | null)?.from;
  const backPath = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/students";
  const here = `${location.pathname}${location.search}`;
  const className = campus?.classes.find((item) => item.id === classId)?.name;
  const failed = roster.error ?? learning.error ?? content.error ?? errors.error;

  if (!campus) return null;
  return <div className="tv4-support tv4-profile">
    <button type="button" className="tv4-back tv4-back--solo" onClick={() => navigate(backPath)}><ChevronLeft aria-hidden="true" size={18} />Quay lại</button>
    <TeacherPageHeader tag="HỒ SƠ HỌC SINH" title={student?.fullName ?? (roster.isLoading ? "Đang tải…" : "Không tìm thấy học sinh")} seed={studentId}
      count={student ? className : undefined}
      action={studentErrors.length > 0 ? <Link className="tv4-btn" to={`/teacher/errors/students/${studentId}`} state={{ from: here }}><LifeBuoy aria-hidden="true" size={17} />{studentErrors.length} câu đang sai</Link> : undefined} />
    <div className="tv4-seg" role="group" aria-label="Nội dung hồ sơ">
      <button type="button" aria-pressed={tab === "overview"} onClick={() => setParams({}, { state: location.state })}>Tổng quan</button>
      <button type="button" aria-pressed={tab === "results"} onClick={() => setParams({ tab: "results" }, { state: location.state })}>Lịch sử làm bài</button>
    </div>
    {tab === "results"
      ? <section className="profile-shell is-v4 tv4-pf-history"><div className="profile-content"><StudentResultsPage /></div></section>
      : failed ? <p className="tv4-notice" role="alert">{errorText(failed)}</p>
      : !student ? (roster.isLoading ? <p className="tv4-notice">Đang tải…</p> : null)
      : learning.isLoading || content.isLoading || errors.isLoading ? <p className="tv4-notice">Đang tổng hợp hồ sơ…</p>
      : <StudentSkillOverview rows={rows} studentId={studentId} from={here} />}
  </div>;
}

export function TeacherStudentProfilePage() {
  const [params] = useSearchParams();
  // One skill's own history (reached from a skill row or from an attempt in "Lịch sử làm bài").
  return params.has("skill") ? <TeacherSkillHistoryPage /> : <StudentProfile />;
}
