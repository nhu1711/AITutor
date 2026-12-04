import { useState, type PropsWithChildren } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Home,
  KeyRound,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/auth";
import { authApi } from "../../features/auth/api/authApi";
import { StudentAvatarMenu } from "./StudentAvatarMenu";
import { useQueryClient } from "@tanstack/react-query";
function Shell({ children, kind }: PropsWithChildren<{ kind: string }>) {
  const teacher = kind === "Không gian giáo viên";
  const parent = kind === "Không gian phụ huynh";
  const { setRole } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);

  async function logout() {
    if (import.meta.env.VITE_API_MODE === "real") {
      await authApi.logout();
    }
    queryClient.removeQueries({ queryKey: ["student-profile"] });
    setRole(null);
    navigate("/login");
  }

  return (
    <main className="learning-shell">
      <nav className="learning-headbar" aria-label="Điều hướng chính">
        <Link className="app-logo-link" to={teacher ? "/teacher" : parent ? "/parent" : "/student"}>
          <img
            className="app-logo"
            src="/images/catemy-logov2.png"
            alt="Catemy"
          />
        </Link>
        <button
          className="headbar-menu-button"
          type="button"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => {
            setMenuOpen((open) => !open);
            setExploreOpen(false);
          }}
        >
          {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <div className={`headbar-links ${menuOpen ? "is-open" : ""}`}>
          {teacher ? <>
            <Link to="/teacher" onClick={() => setMenuOpen(false)}><Home aria-hidden="true" size={18} />Lớp học</Link>
            <Link to="/teacher/analytics" onClick={() => setMenuOpen(false)}><BookOpen aria-hidden="true" size={18} />Tiến độ</Link>
            <Link to="/change-password" onClick={() => setMenuOpen(false)}><KeyRound aria-hidden="true" size={18} />Đổi mật khẩu</Link>
            <button className="headbar-logout" type="button" onClick={logout}><LogOut aria-hidden="true" size={18} />Đăng xuất</button>
          </> : parent ? <>
            <Link to="/parent" onClick={() => setMenuOpen(false)}><Home aria-hidden="true" size={18} />Hồ sơ của con</Link>
            <Link to="/change-password" onClick={() => setMenuOpen(false)}><KeyRound aria-hidden="true" size={18} />Đổi mật khẩu</Link>
            <button className="headbar-logout" type="button" onClick={logout}><LogOut aria-hidden="true" size={18} />Đăng xuất</button>
          </> : <>
          <Link to="/student" onClick={() => setMenuOpen(false)}>
            <Home aria-hidden="true" size={18} />
            Trang chủ
          </Link>
          <div className="headbar-explore">
            <button
              className="explore-trigger"
              type="button"
              aria-expanded={exploreOpen}
              aria-controls="learning-explore-menu"
              onClick={() => {
                setExploreOpen((open) => !open);
                setSelectedGradeId(null);
              }}
            >
              Khám phá
              <ChevronDown aria-hidden="true" size={18} />
            </button>
            {exploreOpen ? (
              <div
                className={`explore-menu ${selectedGradeId ? "is-expanded" : ""}`}
                id="learning-explore-menu"
              >
                <section className="explore-column" aria-label="Chọn khối lớp">
                  <p>Khối lớp</p>
                  <button
                    className={
                      selectedGradeId === "grade-1" ? "is-selected" : ""
                    }
                    type="button"
                    aria-expanded={selectedGradeId === "grade-1"}
                    onClick={() => setSelectedGradeId("grade-1")}
                  >
                    <span>
                      <strong>Lớp 1</strong>
                      <small>Chương trình lớp 1</small>
                    </span>
                    <ChevronRight aria-hidden="true" size={20} />
                  </button>
                </section>
                {selectedGradeId === "grade-1" ? (
                  <section className="explore-column" aria-label="Chọn môn học">
                    <p>Môn học · Lớp 1</p>
                    <Link
                      to="/student/subjects/subject-math-1/topics"
                      onClick={() => {
                        setExploreOpen(false);
                        setMenuOpen(false);
                      }}
                    >
                      <span>
                        <strong>Toán</strong>
                        <small>Các số từ 0 đến 10</small>
                      </span>
                      <ChevronRight aria-hidden="true" size={20} />
                    </Link>
                  </section>
                ) : null}
              </div>
            ) : null}
          </div>
          <Link to="/student/grades" onClick={() => setMenuOpen(false)}>
            <BookOpen aria-hidden="true" size={18} />
            Học bài
          </Link>
          <Link to="/student/assignments" onClick={() => setMenuOpen(false)}>
            <ClipboardList aria-hidden="true" size={18} />
            Bài được giao
          </Link>
          <Link to="/change-password" onClick={() => setMenuOpen(false)}>
            <KeyRound aria-hidden="true" size={18} />
            Đổi mật khẩu
          </Link>
          </>}
        </div>
        {kind === "Không gian học sinh" ? (
          <div className="student-headbar-actions">
            <StudentAvatarMenu
              logout={logout}
              onOpen={() => {
                setMenuOpen(false);
                setExploreOpen(false);
              }}
            />
            <button className="headbar-logout" type="button" onClick={logout}>
              <LogOut aria-hidden="true" size={18} />
              <span>Đăng xuất</span>
            </button>
          </div>
        ) : null}
      </nav>
      <p className="learning-space-label">{kind}</p>
      <div className="learning-shell-content">{children}</div>
    </main>
  );
}
export const StudentLayout = ({ children }: PropsWithChildren) => (
  <Shell kind="Không gian học sinh">{children}</Shell>
);
export const TeacherLayout = ({ children }: PropsWithChildren) => (
  <Shell kind="Không gian giáo viên">{children}</Shell>
);
export const ParentLayout = ({ children }: PropsWithChildren) => (
  <Shell kind="Không gian phụ huynh">{children}</Shell>
);
export const AuthLayout = ({ children }: PropsWithChildren) => (
  <main className="shell login">{children}</main>
);
