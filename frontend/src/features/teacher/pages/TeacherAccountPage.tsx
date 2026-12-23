import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import { teacherApi } from "../api/teacherApi";
import "./teacherStudentLearningPage.css";

export function TeacherAccountPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const account = useQuery({ queryKey: ["teacher", "account"], queryFn: teacherApi.account });
  return <main className="tc-teacher-account">
    <button type="button" className="tc-learning-back" onClick={() => navigate(-1)}>← Quay lại</button>
    <section className="tc-learning-personal card teacher-panel">
      <h2>Thông tin cá nhân</h2>
      {account.isLoading ? <p role="status">Đang tải thông tin…</p> : account.error ? <p role="alert">Không tải được thông tin giáo viên.</p> : <>
        <div className="tc-profile-person"><span className="tc-profile-avatar"><CatemyAvatarSvg aria-hidden="true"/></span><div><strong>{account.data?.fullName || profile?.username || "Chưa có thông tin"}</strong><small>Tài khoản giáo viên</small></div></div>
        <div className="tc-learning-personal-grid"><div><span>Tên đăng nhập</span><strong>{profile?.username || "Chưa có thông tin"}</strong></div><div><span>Email</span><strong>{profile?.email || "Chưa có thông tin"}</strong></div></div>
        <Link className="tc-learning-go-results" to="/change-password">Đổi mật khẩu</Link>
      </>}
    </section>
  </main>;
}
