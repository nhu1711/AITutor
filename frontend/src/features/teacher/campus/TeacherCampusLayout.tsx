import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BarChart3, BookOpen, ChevronDown, ChevronRight, HeartHandshake, LayoutDashboard, LogOut, Menu, KeyRound, School, UserRound, X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { authApi } from "../../auth/api/authApi";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import { AccountMenu } from "../../teacher-parent/components";
import { teacherApi } from "../api/teacherApi";
import { TeacherClassProvider, useTeacherCampus } from "./TeacherClassContext";
// Student header look (Như). Imported only, never edited, so the Student side is untouched.
import "../../../components/layout/studentHeaderV4.css";
import "./assets/style.scoped.css";
import "./assets/ui.scoped.css";
import "./assets/motion.scoped.css";
import "./assets/campus.scoped.css";
import "./teacherCampus.css";
import "./teacherHeader.css";

type TabKey = "overview" | "classes" | "teaching" | "support" | "reports";
type Tab = {
  label: string; to: string; color: string; tone: string; icon: ReactNode;
  match: (pathname: string) => boolean;
  subLinks: Array<{ label: string; to: string; match: (pathname: string) => boolean }>;
};

const icon = (Component: typeof BookOpen) => <Component aria-hidden="true" size={17} />;
const starts = (...prefixes: string[]) => (pathname: string) => prefixes.some((prefix) => pathname.startsWith(prefix));

export const TEACHER_TABS: Record<TabKey, Tab> = {
  overview: {
    label: "Tổng quan", to: "/teacher", color: "#2f6f5e", tone: "is-yellow", icon: icon(LayoutDashboard),
    match: (pathname) => pathname === "/teacher" || pathname === "/teacher/",
    subLinks: [{ label: "Trang chủ", to: "/teacher", match: (pathname) => pathname === "/teacher" || pathname === "/teacher/" }],
  },
  classes: {
    label: "Lớp học", to: "/teacher/classes", color: "#3b6ea5", tone: "is-sky", icon: icon(School),
    match: starts("/teacher/classes", "/teacher/students"),
    subLinks: [
      { label: "Lớp học", to: "/teacher/classes", match: starts("/teacher/classes") },
      { label: "Học sinh", to: "/teacher/students", match: starts("/teacher/students") },
    ],
  },
  teaching: {
    label: "Giảng dạy", to: "/teacher/library", color: "#5b4da6", tone: "is-emerald", icon: icon(BookOpen),
    match: starts("/teacher/library", "/teacher/assignments"),
    subLinks: [
      { label: "Kho học liệu", to: "/teacher/library", match: starts("/teacher/library") },
      { label: "Bài tập đã giao", to: "/teacher/assignments", match: starts("/teacher/assignments") },
    ],
  },
  support: {
    label: "Hỗ trợ học sinh", to: "/teacher/errors", color: "#8c4f6b", tone: "is-coral", icon: icon(HeartHandshake),
    match: starts("/teacher/errors"),
    subLinks: [{ label: "Cần hỗ trợ", to: "/teacher/errors", match: starts("/teacher/errors") }],
  },
  reports: {
    label: "Báo cáo", to: "/teacher/reports", color: "#9a6b2f", tone: "is-sky", icon: icon(BarChart3),
    match: starts("/teacher/reports"),
    subLinks: [{ label: "Báo cáo tiến độ", to: "/teacher/reports", match: starts("/teacher/reports") }],
  },
};
const ORDER = Object.keys(TEACHER_TABS) as TabKey[];
const ACCOUNT_ITEMS = [
  { to: "/teacher/account", label: "Thông tin cá nhân", icon: <UserRound aria-hidden="true" size={18} /> },
  { to: "/teacher/reports", label: "Tiến độ của lớp", icon: <BarChart3 aria-hidden="true" size={18} /> },
  { to: "/change-password", label: "Đổi mật khẩu", icon: <KeyRound aria-hidden="true" size={18} /> },
];

export function resolveTeacherTab(pathname: string): TabKey {
  return ORDER.find((key) => TEACHER_TABS[key].match(pathname)) ?? "overview";
}

export function teacherPageTitle(pathname: string) {
  if (pathname === "/teacher/account") return "Thông tin cá nhân";
  const tab = TEACHER_TABS[resolveTeacherTab(pathname)];
  return tab.subLinks.find((item) => item.match(pathname))?.label ?? tab.label;
}

/** Khối lớp → Lớp: the Teacher version of Student's "Khối lớp & Môn học" dropdown. */
function ClassMenu({ closeSignal }: { closeSignal: string }) {
  const campus = useTeacherCampus();
  const [open, setOpen] = useState(false);
  const [gradeId, setGradeId] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const grades = useQuery({ queryKey: ["teacher", "grades"], queryFn: teacherApi.grades, enabled: open, retry: false });
  const curriculum = useQuery({
    queryKey: ["teacher", campus?.classId, "curriculum"], queryFn: () => teacherApi.curriculum(campus?.classId ?? 0),
    enabled: open && Boolean(campus?.classId), retry: false,
  });

  useEffect(() => { setOpen(false); setGradeId(null); }, [closeSignal]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  const classes = useMemo(() => campus?.classes ?? [], [campus?.classes]);
  const selected = classes.find((item) => item.id === campus?.classId);
  const gradeName = (id: number) => grades.data?.find((grade) => grade.id === id)?.name ?? `Khối ${id}`;
  const gradeIds = useMemo(() => [...new Set(classes.map((item) => item.gradeId))].sort((a, b) => a - b), [classes]);
  if (!campus || campus.pendingApproval) return null;
  const activeGrade = gradeId ?? selected?.gradeId ?? null;
  const subjects = [...new Set((curriculum.data ?? []).map((item) => item.subjectName))];
  const showSubjects = selected !== undefined && activeGrade === selected.gradeId;

  return (
    <div className="student-v4-dropdown" ref={root}>
      <button type="button" className={`student-v4-dropdown-trigger${open ? " is-open" : ""}`} aria-expanded={open}
        aria-controls="teacher-class-menu" aria-label="Chọn lớp" onClick={() => setOpen((value) => !value)}>
        <span>{selected ? `${gradeName(selected.gradeId)} · ${selected.name}` : "Khối lớp & Lớp"}</span>
        <ChevronDown aria-hidden="true" size={16} />
      </button>
      {open && (
        <div id="teacher-class-menu" className={`student-v4-dropdown-panel${activeGrade !== null ? " is-expanded" : ""}${showSubjects ? " tc-v4-three" : ""}`}
          role="region" aria-label="Chọn khối lớp và lớp">
          <div className="student-v4-dropdown-col">
            <p className="student-v4-dropdown-heading">Khối lớp</p>
            {gradeIds.length === 0 ? <p className="student-v4-dropdown-empty">Bạn chưa có lớp nào.</p>
              : gradeIds.map((id) => (
                <button key={id} type="button" aria-expanded={id === activeGrade}
                  className={`student-v4-dropdown-item${id === activeGrade ? " is-selected" : ""}`} onClick={() => setGradeId(id)}>
                  <span><strong>{gradeName(id)}</strong></span><ChevronRight aria-hidden="true" size={16} />
                </button>
              ))}
          </div>
          {activeGrade !== null && (
            <div className="student-v4-dropdown-col">
              <p className="student-v4-dropdown-heading">Lớp · {gradeName(activeGrade)}</p>
              {classes.filter((item) => item.gradeId === activeGrade).map((item) => (
                <button key={item.id} type="button" className={`student-v4-dropdown-item${item.id === campus.classId ? " is-selected" : ""}`}
                  onClick={() => campus.setClassId(item.id)}>
                  <span><strong>{item.name}</strong><small>{item.studentCount} học sinh</small></span><ChevronRight aria-hidden="true" size={16} />
                </button>
              ))}
            </div>
          )}
          {showSubjects && (
            <div className="student-v4-dropdown-col">
              <p className="student-v4-dropdown-heading">Môn học · {selected?.name}</p>
              {curriculum.isLoading ? <p className="student-v4-dropdown-empty">Đang tải môn học…</p>
                : subjects.length === 0 ? <p className="student-v4-dropdown-empty">Chưa có môn học.</p>
                : subjects.map((name) => (
                  <Link key={name} to="/teacher/library" className="student-v4-dropdown-item" onClick={() => setOpen(false)}>
                    <span><strong>{name}</strong></span><ChevronRight aria-hidden="true" size={16} />
                  </Link>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Shell() {
  const { setRole } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  async function logout() {
    if (import.meta.env.VITE_API_MODE === "real") await authApi.logout();
    queryClient.removeQueries({ queryKey: ["teacher"] });
    setRole(null);
    navigate("/login");
  }

  const activeKey = resolveTeacherTab(pathname);
  const active = TEACHER_TABS[activeKey];

  return (
    <div className="tc-v4-root">
      <header className="student-v4-header">
        <div className="student-v4-top">
          <div className="student-v4-left">
            <Link className="student-v4-brand" to="/teacher"><CatemyAvatarSvg className="student-v4-brand-avatar" /><span className="student-v4-brand-name">CATEMY</span></Link>
            <nav className="student-v4-tabs" aria-label="Điều hướng giáo viên">
              {ORDER.map((key) => {
                const tab = TEACHER_TABS[key];
                const isActive = key === activeKey;
                return (
                  <Link key={key} to={tab.to} className={`student-v4-tab${isActive ? " is-active" : ""}`}
                    style={isActive ? { backgroundColor: tab.color } : undefined} aria-current={isActive ? "page" : undefined}>
                    {tab.icon}<span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="student-v4-right">
            <div className="student-headbar-actions">
              <AccountMenu label="Tài khoản giáo viên" items={ACCOUNT_ITEMS} logout={logout} onOpen={() => setMenuOpen(false)} />
              <button className="headbar-logout" type="button" onClick={() => void logout()}><LogOut aria-hidden="true" size={18} /><span>Đăng xuất</span></button>
            </div>
            <button className="student-v4-menu-btn" type="button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}>
              {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
            </button>
          </div>
        </div>
        <nav className="student-v4-subnav" style={{ backgroundColor: active.color }} aria-label="Mục con giáo viên">
          <div className="student-v4-subnav-inner">
            {active.subLinks.map((item) => (
              <Link key={item.to} to={item.to} className={`student-v4-sublink${item.match(pathname) ? " is-current" : ""}`}>{item.label}</Link>
            ))}
            <ClassMenu closeSignal={pathname} />
          </div>
        </nav>
        <div className={`student-v4-mobile-drawer${menuOpen ? " is-open" : ""}`}>
          {ORDER.map((key) => (
            <Link key={key} to={TEACHER_TABS[key].to} className={`student-v4-mobile-tab ${TEACHER_TABS[key].tone}`} onClick={() => setMenuOpen(false)}>
              {TEACHER_TABS[key].icon}<span>{TEACHER_TABS[key].label}</span>
            </Link>
          ))}
        </div>
      </header>
      <div className="teacher-campus tc-v4" data-tab={activeKey}>
        <main><div id="page"><Outlet /></div></main>
      </div>
    </div>
  );
}

/** Teacher workspace. Header copies the Student V4 two-tier tab header; routes render inside the Outlet. */
export function TeacherCampusLayout() {
  return <TeacherClassProvider><Shell /></TeacherClassProvider>;
}
