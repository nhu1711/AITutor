import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen, ChartNoAxesCombined, ChevronDown, KeyRound, LayoutDashboard, LibraryBig, Lightbulb, LogOut,
  Menu, School, SearchCheck, Users,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { authApi } from "../../auth/api/authApi";
import { TeacherClassProvider, useTeacherCampus } from "./TeacherClassContext";
import "./assets/style.scoped.css";
import "./assets/ui.scoped.css";
import "./assets/motion.scoped.css";
import "./assets/campus.scoped.css";
import "./teacherCampus.css";

type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean };

const MAIN: NavItem[] = [
  { to: "/teacher", label: "Tổng quan", icon: <LayoutDashboard aria-hidden="true" size={20} />, end: true },
  { to: "/teacher/classes", label: "Lớp học", icon: <School aria-hidden="true" size={20} /> },
  { to: "/teacher/students", label: "Học sinh", icon: <Users aria-hidden="true" size={20} /> },
];
const TEACHING: NavItem[] = [
  { to: "/teacher/assignments", label: "Bài tập", icon: <BookOpen aria-hidden="true" size={20} /> },
  { to: "/teacher/library", label: "Kho học liệu", icon: <LibraryBig aria-hidden="true" size={20} /> },
  { to: "/teacher/reports", label: "Báo cáo", icon: <ChartNoAxesCombined aria-hidden="true" size={20} /> },
];
const SUPPORT: NavItem[] = [
  { to: "/teacher/errors", label: "Phân tích lỗi", icon: <SearchCheck aria-hidden="true" size={20} /> },
  { to: "/teacher/recommendations", label: "Đề xuất ôn tập", icon: <Lightbulb aria-hidden="true" size={20} /> },
];
const ALL = [...MAIN, ...TEACHING, ...SUPPORT];

export function teacherPageTitle(pathname: string) {
  const match = [...ALL].sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.end ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to)));
  return match?.label ?? "Giáo viên";
}

function initials(name: string) {
  const parts = name.replace(/[^\p{L}\p{N} ._-]/gu, "").split(/[ ._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "G") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

const today = () => new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

function ClassPicker() {
  const campus = useTeacherCampus();
  if (!campus || campus.pendingApproval || campus.classes.length === 0) return null;
  return (
    <select id="choose" aria-label="Chọn lớp" value={campus.classId ?? ""}
      onChange={(event) => campus.setClassId(Number(event.target.value))}>
      {campus.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  );
}

function ProfileMenu({ name, logout }: { name: string; logout: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  return (
    <div className="tc-profile" ref={root}>
      <button type="button" className="profile" aria-haspopup="menu" aria-expanded={open}
        aria-label="Tài khoản giáo viên" onClick={() => setOpen((value) => !value)}>
        <span className="avatar teacher" aria-hidden="true">{initials(name)}</span>
        <span className="tc-profile-name">{name}<small>Giáo viên</small></span>
        <ChevronDown aria-hidden="true" size={18} />
      </button>
      {open && (
        <div className="tc-profile-menu" role="menu" aria-label="Tài khoản giáo viên">
          <Link role="menuitem" to="/change-password"><KeyRound aria-hidden="true" size={18} />Đổi mật khẩu</Link>
          <button role="menuitem" type="button" className="tc-logout" onClick={logout}>
            <LogOut aria-hidden="true" size={18} />Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

function Shell() {
  const { profile, setRole } = useAuth();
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

  const name = profile?.username || profile?.email || "Giáo viên";
  const link = (item: NavItem) => (
    <NavLink key={item.to} to={item.to} end={item.end}
      className={({ isActive }) => `nav${isActive ? " on" : ""}`}>
      {item.icon}{item.label}
    </NavLink>
  );

  return (
    <div className={`teacher-campus${menuOpen ? " open" : ""}`}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <clipPath id="catLogo" clipPathUnits="objectBoundingBox">
            <path d="M.006 .62 Q.07 -.26 .34 .09 L.41 .15 L.58 .15 Q.87 -.23 .93 .3 Q1.23 1.01 .51 .98 Q0 .98 .006 .62" />
          </clipPath>
          <clipPath id="nap" clipPathUnits="objectBoundingBox">
            <path transform="scale(.0047619 .00625)"
              d="M29 85Q17 65 38 41Q62 -14 72 25L99 26Q165 5 177 64Q201 80 178 102Q153 117 125 109Q86 123 69 111L58 109Q17 113 29 85" />
          </clipPath>
        </defs>
      </svg>
      <div className="horizon" aria-hidden="true" />
      <div id="shade" aria-hidden="true" onClick={() => setMenuOpen(false)} />
      <aside id="sidebar" aria-label="Điều hướng giáo viên">
        <Link className="logo" to="/teacher"><span className="mark" aria-hidden="true" />Catemy</Link>
        <nav aria-label="Điều hướng giáo viên" className="tc-nav">
          {MAIN.map(link)}
          <p className="navtitle">Giảng dạy</p>
          {TEACHING.map(link)}
          <p className="navtitle">Hỗ trợ học sinh</p>
          {SUPPORT.map(link)}
        </nav>
        <div className="spacer" />
        <div className="napbox" aria-hidden="true"><span className="nap" /><b className="zzz">ᴢ z Z</b></div>
        <div className="settings">
          <NavLink to="/change-password" className="nav"><KeyRound aria-hidden="true" size={20} />Đổi mật khẩu</NavLink>
        </div>
      </aside>
      <main>
        <header id="bar">
          <div className="heading">
            <button type="button" className="round menuBtn" aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
              <Menu aria-hidden="true" size={20} />
            </button>
            <h1>{teacherPageTitle(pathname)}</h1>
            <ClassPicker />
          </div>
          <div className="tools">
            <span className="date">{today()}</span>
            <ProfileMenu name={name} logout={() => void logout()} />
          </div>
        </header>
        <div id="page"><Outlet /></div>
      </main>
    </div>
  );
}

/** Teacher workspace from Kha's V4 "Sân trường" design. Routes render inside the Outlet. */
export function TeacherCampusLayout() {
  return <TeacherClassProvider><Shell /></TeacherClassProvider>;
}
