import { ArrowLeft, BarChart3, ClipboardList, UserRound } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";
import { StudentPersonalInfoPage, StudentProgressPage, StudentResultsPage } from "./TeacherStudentProfileContent";
import { TeacherStudentEvidencePage } from "./TeacherStudentLearningPage";
import "../../student-profile/studentProfileV4.css";
import "./teacherStudentProfileLayout.css";

export function TeacherStudentProfilePage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  if (params.has("skill")) return <TeacherStudentEvidencePage/>;
  const tab = params.get("tab") || "info";
  const from = (location.state as { from?: unknown } | null)?.from;
  const back = typeof from === "string" && from.startsWith("/teacher") ? from : "/teacher/students";
  return <div>
    <button type="button" className="tc-learning-back" onClick={() => navigate(back)}><ArrowLeft aria-hidden="true" size={18}/> Quay lại</button>
    <section className="profile-shell is-v4">
      <nav className="profile-nav" aria-label="Hồ sơ học sinh">
        <div className="profile-v4-brand"><CatemyMiniCatSvg variant="catemy" className="profile-v4-brand-cat"/><h1>Hồ sơ học sinh</h1></div>
        <div className="profile-nav-links">
          {([ ["info", "Thông tin cá nhân", UserRound], ["results", "Kết quả bài làm", ClipboardList], ["progress", "Tiến độ học tập", BarChart3] ] as const).map(([id, label, Icon]) => <Link key={id} className={tab === id ? "active" : ""} to={`?tab=${id}`} state={location.state}><Icon aria-hidden="true" size={18}/><span>{label}</span></Link>)}
        </div>
      </nav>
      <div className="profile-content">{tab === "results" ? <StudentResultsPage/> : tab === "progress" ? <StudentProgressPage/> : <StudentPersonalInfoPage/>}</div>
    </section>
  </div>;
}
