import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen, ChevronDown, History, KeyRound, LayoutDashboard, LogOut, Menu, Target, UserPlus, UserRound,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { authApi } from "../../auth/api/authApi";
import { parentApi } from "../api/parentApi";
import { ParentHomeProvider, useParentHome } from "./ParentHomeContext";
import { initial } from "./dates";
import "../../teacher/campus/assets/style.scoped.css";
import "../../teacher/campus/assets/ui.scoped.css";
import "../../teacher/campus/assets/motion.scoped.css";
import "../../teacher/campus/assets/campus.scoped.css";
import "../../teacher/campus/teacherCampus.css";
import "./parentHome.css";

type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean; badge?: number };

export const PARENT_PAGES = [
  { to: "/parent", label: "Tổng quan", end: true },
  { to: "/parent/skills", label: "Kỹ năng" },
  { to: "/parent/assignments", label: "Bài được giao" },
  { to: "/parent/activity", label: "Hoạt động" },
  { to: "/parent/link", label: "Liên kết con" },
  { to: "/parent/account", label: "Tài khoản của tôi" },
];

export function parentPageTitle(pathname: string) {
  const match = [...PARENT_PAGES].sort((a, b) => b.to.length - a.to.length)
    .find((item) => (item.end ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to)));
  return match?.label ?? "Phụ huynh";
}

function ChildSwitch() {
  const { children, studentId, selectChild } = useParentHome();
  if (children.length === 0) return null;
  if (children.length > 3) {
    return (
      <select id="choose" aria-label="Chọn con" value={studentId ?? ""}
        onChange={(event) => selectChild(Number(event.target.value))}>
        {children.map((item) => <option key={item.studentId} value={item.studentId}>{item.fullName}</option>)}
      </select>
    );
  }
  return (
    <div className="ph-kids" role="group" aria-label="Chọn con">
      {children.map((item, index) => (
        <button key={item.studentId} type="button" aria-pressed={item.studentId === studentId}
          className={item.studentId === studentId ? "on" : ""} onClick={() => selectChild(item.studentId)}>
          <i className={`tone-${index % 3}`} aria-hidden="true">{initial(item.fullName)}</i>
          {item.fullName.trim().split(/\s+/).slice(-2).join(" ")}
        </button>
      ))}
    </div>
  );
}

function ProfileMenu({ name, logout }: { name: string; logout: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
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
        aria-label="Tài khoản phụ huynh" onClick={() => setOpen((value) => !value)}>
        <span className="avatar teacher" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <span className="tc-profile-name">{name}<small>Phụ huynh</small></span>
        <ChevronDown aria-hidden="true" size={18} />
      </button>
      {open && (
        <div className="tc-profile-menu" role="menu" aria-label="Tài khoản phụ huynh">
          <Link role="menuitem" to="/parent/account"><UserRound aria-hidden="true" size={18} />Tài khoản của tôi</Link>
          <Link role="menuitem" to="/change-password"><KeyRound aria-hidden="true" size={18} />Đổi mật khẩu</Link>
          <button role="menuitem" type="button" className="tc-logout" onClick={logout}>
            <LogOut aria-hidden="true" size={18} />Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

const today = () => new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

function Shell({ sidebarExtra }: { sidebarExtra?: ReactNode }) {
  const { profile, setRole } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const { studentId } = useParentHome();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  const assignments = useQuery({
    queryKey: ["parent", "assignments", studentId],
    queryFn: () => parentApi.assignments(studentId ?? 0), enabled: studentId !== null,
  });
  const pending = (assignments.data ?? []).filter((item) => item.status !== "COMPLETED").length;

  async function logout() {
    if (import.meta.env.VITE_API_MODE === "real") await authApi.logout();
    queryClient.removeQueries({ queryKey: ["parent"] });
    setRole(null);
    navigate("/login");
  }

  const main: NavItem[] = [
    { to: "/parent", label: "Tổng quan", icon: <LayoutDashboard aria-hidden="true" size={20} />, end: true },
    { to: "/parent/skills", label: "Kỹ năng", icon: <Target aria-hidden="true" size={20} /> },
    { to: "/parent/assignments", label: "Bài được giao", icon: <BookOpen aria-hidden="true" size={20} />, badge: pending },
    { to: "/parent/activity", label: "Hoạt động", icon: <History aria-hidden="true" size={20} /> },
  ];
  const link = (item: NavItem) => (
    <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav${isActive ? " on" : ""}`}>
      {item.icon}{item.label}
      {!!item.badge && <span className="ph-count" aria-label={`${item.badge} bài chưa xong`}>{item.badge}</span>}
    </NavLink>
  );
  const name = profile?.username || profile?.email || "Phụ huynh";

  return (
    <div className={`teacher-campus parent-home${menuOpen ? " open" : ""}`}>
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
      <aside id="sidebar" aria-label="Điều hướng phụ huynh">
        <Link className="logo" to="/parent"><span className="mark" aria-hidden="true" />Catemy</Link>
        <nav aria-label="Điều hướng phụ huynh" className="tc-nav">
          {main.map(link)}
          <p className="navtitle">Gia đình</p>
          {link({ to: "/parent/link", label: "Liên kết con", icon: <UserPlus aria-hidden="true" size={20} /> })}
        </nav>
        <div className="spacer" />
        {sidebarExtra ?? <div className="napbox" aria-hidden="true"><span className="nap" /><b className="zzz">ᴢ z Z</b></div>}
        <div className="settings">
          <NavLink to="/parent/account" className={({ isActive }) => `nav${isActive ? " on" : ""}`}>
            <UserRound aria-hidden="true" size={20} />Tài khoản của tôi
          </NavLink>
        </div>
      </aside>
      <main>
        <header id="bar">
          <div className="heading">
            <button type="button" className="round menuBtn" aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
              <Menu aria-hidden="true" size={20} />
            </button>
            <h1>{parentPageTitle(pathname)}</h1>
            <ChildSwitch />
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

/** Parent workspace: the Teacher campus shell with a warm "home" accent. Routes render in the Outlet. */
export function ParentHomeLayout() {
  return <ParentHomeProvider><Shell /></ParentHomeProvider>;
}
