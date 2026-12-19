import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Home,
  KeyRound,
  LogOut,
  Menu,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../app/auth";
import { authApi } from "../../features/auth/api/authApi";
import { learningApi } from "../../features/learning/api/learningApi";
import { StudentAvatarMenu } from "./StudentAvatarMenu";
import { ParentAccountMenu } from "../../features/parent/components/ParentAccountMenu";
import { CatemyAvatarSvg } from "../ui/CatemyMascot";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import "./teacherLayout.css";
import "./studentHeaderV4.css";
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
            <Link to="/parent" onClick={() => setMenuOpen(false)}><Home aria-hidden="true" size={18} />Tiến độ của con</Link>
            <Link to="/parent/account" onClick={() => setMenuOpen(false)}><UserRound aria-hidden="true" size={18} />Tài khoản của tôi</Link>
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
        ) : parent ? (
          <div className="tp-headbar-actions">
            <ParentAccountMenu logout={logout} onOpen={() => setMenuOpen(false)} />
          </div>
        ) : null}
      </nav>
      <p className="learning-space-label">{kind}</p>
      <div className="learning-shell-content">{children}</div>
    </main>
  );
}
type StudentTabKey = "learn" | "practice" | "assigned" | "progress";

const STUDENT_TABS: Record<
  StudentTabKey,
  {
    label: string;
    to: string;
    color: string;
    mobileTone: string;
    hasGradeDropdown?: boolean;
    subLinks: Array<{ label: string; to: string }>;
  }
> = {
  learn: {
    label: "Học bài",
    to: "/student",
    color: "#00b86b",
    mobileTone: "is-yellow",
    hasGradeDropdown: true,
    subLinks: [{ label: "Trang chủ", to: "/student" }],
  },
  practice: {
    label: "Luyện tập",
    to: "/student/practice",
    color: "#ff6b00",
    mobileTone: "is-emerald",
    hasGradeDropdown: true,
    subLinks: [
      { label: "Kho luyện tập", to: "/student/practice" },
      { label: "Kết quả bài làm", to: "/student/profile/results" },
    ],
  },
  assigned: {
    label: "Bài được giao",
    to: "/student/assignments",
    color: "#7c00ff",
    mobileTone: "is-coral",
    subLinks: [{ label: "Danh sách bài được giao", to: "/student/assignments" }],
  },
  progress: {
    label: "Tiến độ",
    to: "/student/profile/progress",
    color: "#2563eb",
    mobileTone: "is-sky",
    subLinks: [
      { label: "Tiến độ & mức thành thạo", to: "/student/profile/progress" },
      { label: "Thông tin cá nhân", to: "/student/profile/info" },
      { label: "Liên kết phụ huynh", to: "/student/parent-link" },
      { label: "Đổi mật khẩu", to: "/change-password" },
    ],
  },
};

function resolveStudentTab(pathname: string, search: string): StudentTabKey {
  if (pathname.startsWith("/student/assignments")) return "assigned";
  if (
    pathname.startsWith("/student/profile/results") ||
    pathname.includes("/practice") ||
    search.includes("tab=practice")
  ) {
    return "practice";
  }
  if (
    pathname.startsWith("/student/profile") ||
    pathname.startsWith("/student/parent-link") ||
    pathname.startsWith("/change-password")
  ) {
    return "progress";
  }
  return "learn";
}

export function StudentLayout({ children }: PropsWithChildren) {
  const { setRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [selectedGradeId, setSelectedGradeId] = useState<string>("");
  const exploreRef = useRef<HTMLDivElement | null>(null);

  const activeTabKey = resolveStudentTab(location.pathname, location.search);
  const activeTab = STUDENT_TABS[activeTabKey];
  const isLessonDetail = /^\/student\/lessons\/[^/]+\/?$/.test(location.pathname);
  const isFullBleed =
    location.pathname === "/student" ||
    location.pathname === "/student/" ||
    location.pathname === "/student/grades" ||
    location.pathname.endsWith("/subjects") ||
    location.pathname.endsWith("/topics") ||
    location.pathname.startsWith("/student/practice") ||
    location.pathname === "/student/assignments" ||
    isLessonDetail;

  const gradesQuery = useQuery({
    queryKey: ["learning", "grades"],
    queryFn: learningApi.getGrades,
    enabled: exploreOpen,
  });

  const subjectsQuery = useQuery({
    queryKey: ["learning", "subjects", selectedGradeId],
    queryFn: () => learningApi.getSubjects(selectedGradeId),
    enabled: exploreOpen && Boolean(selectedGradeId),
  });

  useEffect(() => {
    if (!exploreOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (exploreRef.current && !exploreRef.current.contains(event.target as Node)) {
        setExploreOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setExploreOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exploreOpen]);

  async function logout() {
    if (import.meta.env.VITE_API_MODE === "real") {
      await authApi.logout();
    }
    queryClient.removeQueries({ queryKey: ["student-profile"] });
    setRole(null);
    navigate("/login");
  }

  return (
    <main className="student-v4-shell">
      <header className="student-v4-header">
        <div className="student-v4-top">
          <div className="student-v4-left">
            <Link
              className="student-v4-brand"
              to="/student"
              onClick={() => {
                setMenuOpen(false);
                setExploreOpen(false);
              }}
            >
              <CatemyAvatarSvg className="student-v4-brand-avatar" />
              <span className="student-v4-brand-name">CATEMY</span>
            </Link>

            <nav className="student-v4-tabs" aria-label="Điều hướng chính">
              {(Object.keys(STUDENT_TABS) as StudentTabKey[]).map((key) => {
                const tab = STUDENT_TABS[key];
                const isActive = key === activeTabKey;
                const Icon =
                  key === "learn"
                    ? BookOpen
                    : key === "practice"
                      ? Sparkles
                      : key === "assigned"
                        ? ClipboardList
                        : BarChart3;
                return (
                  <Link
                    key={key}
                    to={tab.to}
                    className={`student-v4-tab ${isActive ? "is-active" : ""}`}
                    style={isActive ? { backgroundColor: tab.color } : undefined}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setExploreOpen(false)}
                  >
                    <Icon aria-hidden="true" size={17} />
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="student-v4-right">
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
            <button
              className="student-v4-menu-btn"
              type="button"
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen}
              onClick={() => {
                setMenuOpen((open) => !open);
                setExploreOpen(false);
              }}
            >
              {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
            </button>
          </div>
        </div>

        <nav
          className="student-v4-subnav"
          style={{ backgroundColor: activeTab.color }}
          aria-label="Mục con học sinh"
        >
          <div className="student-v4-subnav-inner">
            {activeTab.subLinks.map((item) => {
              const current = `${location.pathname}${location.search}` === item.to;
              return (
                <Link
                  key={item.to + item.label}
                  to={item.to}
                  className={`student-v4-sublink ${current ? "is-current" : ""}`}
                  onClick={() => setExploreOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}

            {activeTab.hasGradeDropdown ? (
              <div className="student-v4-dropdown" ref={exploreRef}>
                <button
                  type="button"
                  className={`student-v4-dropdown-trigger ${exploreOpen ? "is-open" : ""}`}
                  aria-expanded={exploreOpen}
                  aria-controls="student-v4-grade-menu"
                  onClick={() => {
                    setExploreOpen((open) => {
                      const next = !open;
                      if (!next) setSelectedGradeId("");
                      return next;
                    });
                  }}
                >
                  <span>Khối lớp &amp; Môn học</span>
                  <ChevronDown aria-hidden="true" size={16} />
                </button>

                {exploreOpen ? (
                  <div
                    id="student-v4-grade-menu"
                    className={`student-v4-dropdown-panel ${selectedGradeId ? "is-expanded" : ""}`}
                    role="region"
                    aria-label="Chọn khối lớp và môn học"
                  >
                    <div className="student-v4-dropdown-col">
                      <p className="student-v4-dropdown-heading">Khối lớp</p>
                      {gradesQuery.isLoading ? (
                        <p className="student-v4-dropdown-empty">Đang tải khối lớp…</p>
                      ) : gradesQuery.data && gradesQuery.data.length > 0 ? (
                        gradesQuery.data.map((grade) => {
                          const selected = grade.id === selectedGradeId;
                          return (
                            <button
                              key={grade.id}
                              type="button"
                              aria-expanded={selected}
                              className={`student-v4-dropdown-item ${selected ? "is-selected" : ""}`}
                              onClick={() => setSelectedGradeId(grade.id)}
                            >
                              <span>
                                <strong>{grade.name}</strong>
                              </span>
                              <ChevronRight aria-hidden="true" size={16} />
                            </button>
                          );
                        })
                      ) : (
                        <Link
                          className="student-v4-dropdown-item"
                          to="/student/grades"
                          onClick={() => {
                            setExploreOpen(false);
                            setSelectedGradeId("");
                          }}
                        >
                          <span>
                            <strong>Xem tất cả khối lớp</strong>
                          </span>
                          <ChevronRight aria-hidden="true" size={16} />
                        </Link>
                      )}
                    </div>

                    {selectedGradeId ? (
                      <div className="student-v4-dropdown-col">
                        <p className="student-v4-dropdown-heading">
                          Môn học
                          {gradesQuery.data?.find((g) => g.id === selectedGradeId)?.name
                            ? ` · ${gradesQuery.data.find((g) => g.id === selectedGradeId)?.name}`
                            : ""}
                        </p>
                        {subjectsQuery.isLoading ? (
                          <p className="student-v4-dropdown-empty">Đang tải môn học…</p>
                        ) : subjectsQuery.data && subjectsQuery.data.length > 0 ? (
                          subjectsQuery.data.map((subject) => (
                            <Link
                              key={subject.id}
                              to={
                                activeTabKey === "practice"
                                  ? `/student/practice/subjects/${subject.id}`
                                  : `/student/subjects/${subject.id}/topics`
                              }
                              className="student-v4-dropdown-item"
                              onClick={() => {
                                setExploreOpen(false);
                                setSelectedGradeId("");
                              }}
                            >
                              <span>
                                <strong>{subject.name}</strong>
                              </span>
                              <ChevronRight aria-hidden="true" size={16} />
                            </Link>
                          ))
                        ) : (
                          <p className="student-v4-dropdown-empty">Chưa có môn học cho khối này.</p>
                        )}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </nav>

        <div className={`student-v4-mobile-drawer ${menuOpen ? "is-open" : ""}`}>
          {(Object.keys(STUDENT_TABS) as StudentTabKey[]).map((key) => {
            const tab = STUDENT_TABS[key];
            const Icon =
              key === "learn"
                ? BookOpen
                : key === "practice"
                  ? Sparkles
                  : key === "assigned"
                    ? ClipboardList
                    : BarChart3;
            return (
              <Link
                key={key}
                to={tab.to}
                className={`student-v4-mobile-tab ${tab.mobileTone}`}
                onClick={() => setMenuOpen(false)}
              >
                <Icon aria-hidden="true" size={20} />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      <div className={`student-v4-content ${isFullBleed ? "is-student-home" : ""}`}>
        {children}
      </div>
    </main>
  );
}
export function TeacherLayout({ children }: PropsWithChildren) {
  const { profile, setRole } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function logout() {
    if (import.meta.env.VITE_API_MODE === "real") {
      await authApi.logout();
    }
    queryClient.removeQueries({ queryKey: ["student-profile"] });
    queryClient.removeQueries({ queryKey: ["teacher"] });
    setRole(null);
    navigate("/login");
  }

  const displayName = profile?.username || profile?.email || "Giáo viên";

  return (
    <div className="teacher-shell">
      <header className="teacher-mobile-bar">
        <Link className="teacher-brand" to="/teacher">
          <img className="teacher-brand-logo" src="/images/catemy-logov2.png" alt="Catemy" />
          <span className="teacher-role-badge">Giáo viên</span>
        </Link>
        <button
          type="button"
          className="teacher-menu-toggle"
          aria-label={sidebarOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((open) => !open)}
        >
          {sidebarOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
        </button>
      </header>

      {sidebarOpen && (
        <div
          className="teacher-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`teacher-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="teacher-sidebar-top">
          <Link className="teacher-brand" to="/teacher" onClick={() => setSidebarOpen(false)}>
            <img className="teacher-brand-logo" src="/images/catemy-logov2.png" alt="Catemy" />
            <span className="teacher-role-badge">Giáo viên</span>
          </Link>
          <button
            type="button"
            className="teacher-sidebar-close"
            aria-label="Đóng thanh điều hướng"
            onClick={() => setSidebarOpen(false)}
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>

        <nav className="teacher-sidebar-nav" aria-label="Điều hướng giáo viên">
          <p className="teacher-nav-group-label">Giảng dạy</p>
          <NavLink
            end
            to="/teacher"
            className={({ isActive }) => `teacher-nav-link ${isActive ? "is-active" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <Home aria-hidden="true" size={18} />
            <span>Lớp học</span>
          </NavLink>
          <NavLink
            to="/teacher/analytics"
            className={({ isActive }) => `teacher-nav-link ${isActive ? "is-active" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <BookOpen aria-hidden="true" size={18} />
            <span>Tiến độ</span>
          </NavLink>

          <p className="teacher-nav-group-label">Tài khoản</p>
          <NavLink
            to="/change-password"
            className={({ isActive }) => `teacher-nav-link ${isActive ? "is-active" : ""}`}
            onClick={() => setSidebarOpen(false)}
          >
            <KeyRound aria-hidden="true" size={18} />
            <span>Đổi mật khẩu</span>
          </NavLink>
        </nav>

        <div className="teacher-sidebar-footer">
          <div className="teacher-account-card">
            <small>Không gian giáo viên</small>
            <strong title={displayName}>{displayName}</strong>
          </div>
          <button type="button" className="teacher-sidebar-logout" onClick={logout}>
            <LogOut aria-hidden="true" size={17} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <main className="teacher-main">
        <div className="learning-shell-content">{children}</div>
      </main>
    </div>
  );
}
export const ParentLayout = ({ children }: PropsWithChildren) => (
  <Shell kind="Không gian phụ huynh">{children}</Shell>
);
export const AuthLayout = ({ children }: PropsWithChildren) => (
  <main className="shell login">{children}</main>
);
