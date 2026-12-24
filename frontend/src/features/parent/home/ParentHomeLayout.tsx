import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, Home, LogOut, Menu, Plus, Target, Users, X, Activity } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { authApi } from "../../auth/api/authApi";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import { ParentAccountMenu } from "../components/ParentAccountMenu";
import { parentApi } from "../api/parentApi";
import { parentGradeName } from "../pages/parentFormat";
import { ParentHomeProvider, useParentHome } from "./ParentHomeContext";
import { firstName } from "./dates";
// Same Student V4 header and Teacher theme, so all three roles look like one product.
import "../../../components/layout/studentHeaderV4.css";
import "../../teacher/campus/assets/style.scoped.css";
import "../../teacher/campus/assets/ui.scoped.css";
import "../../teacher/campus/assets/motion.scoped.css";
import "../../teacher/campus/assets/campus.scoped.css";
import "../../teacher/campus/teacherCampus.css";
import "../../teacher/campus/teacherHeader.css";
import "./parentHome.css";

type TabKey = "overview" | "learning" | "assignments" | "activity" | "family";
type Tab = {
  label: string; to: string; color: string; tone: string; icon: ReactNode;
  match: (pathname: string) => boolean;
  subLinks: Array<{ label: string; to: string; match: (pathname: string) => boolean }>;
};

const icon = (Component: typeof BookOpen) => <Component aria-hidden="true" size={17} />;
const starts = (...prefixes: string[]) => (pathname: string) => prefixes.some((prefix) => pathname.startsWith(prefix));
const exact = (path: string) => (pathname: string) => pathname === path || pathname === `${path}/`;

export const PARENT_TABS: Record<TabKey, Tab> = {
  overview: {
    label: "Tổng quan", to: "/parent", color: "#00b86b", tone: "is-yellow", icon: icon(Home),
    match: exact("/parent"), subLinks: [{ label: "Con học thế nào", to: "/parent", match: exact("/parent") }],
  },
  learning: {
    label: "Việc học", to: "/parent/learning", color: "#2563eb", tone: "is-sky", icon: icon(Target),
    match: starts("/parent/learning"), subLinks: [{ label: "Con đang học gì", to: "/parent/learning", match: starts("/parent/learning") }],
  },
  assignments: {
    label: "Bài được giao", to: "/parent/assignments", color: "#ff6b00", tone: "is-coral", icon: icon(BookOpen),
    match: starts("/parent/assignments"), subLinks: [{ label: "Bài tập của con", to: "/parent/assignments", match: starts("/parent/assignments") }],
  },
  activity: {
    label: "Hoạt động", to: "/parent/activity", color: "#e11d8f", tone: "is-emerald", icon: icon(Activity),
    match: starts("/parent/activity"), subLinks: [{ label: "Nhật ký học", to: "/parent/activity", match: starts("/parent/activity") }],
  },
  family: {
    label: "Gia đình", to: "/parent/link", color: "#7c00ff", tone: "is-sky", icon: icon(Users),
    match: starts("/parent/link", "/parent/account"),
    subLinks: [
      { label: "Liên kết con", to: "/parent/link", match: starts("/parent/link") },
      { label: "Tài khoản của tôi", to: "/parent/account", match: starts("/parent/account") },
    ],
  },
};
const ORDER = Object.keys(PARENT_TABS) as TabKey[];

export function resolveParentTab(pathname: string): TabKey {
  return ORDER.find((key) => PARENT_TABS[key].match(pathname)) ?? "overview";
}

export function parentPageTitle(pathname: string) {
  const tab = PARENT_TABS[resolveParentTab(pathname)];
  return tab.subLinks.find((item) => item.match(pathname))?.label ?? tab.label;
}

/** Which child the whole Parent area is showing. Sits in the sub-navigation like Student's "Khối lớp & Môn học". */
function ChildMenu({ closeSignal }: { closeSignal: string }) {
  const { children, child, selectChild } = useParentHome();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [closeSignal]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  return (
    <div className="student-v4-dropdown ph-child-menu" ref={root}>
      <button type="button" className={`student-v4-dropdown-trigger${open ? " is-open" : ""}`} aria-expanded={open}
        aria-controls="parent-child-menu" aria-label="Chọn con" onClick={() => setOpen((value) => !value)}>
        <span>{child ? `Con: ${firstName(child.fullName)}` : "Chọn con"}</span>
        <ChevronDown aria-hidden="true" size={16} />
      </button>
      {open && (
        <div id="parent-child-menu" className="student-v4-dropdown-panel" role="region" aria-label="Chọn con">
          <div className="student-v4-dropdown-col">
            <p className="student-v4-dropdown-heading">Con của bạn</p>
            {children.length === 0 && <p className="student-v4-dropdown-empty">Chưa liên kết con nào.</p>}
            {children.map((item) => (
              <button key={item.studentId} type="button" aria-pressed={item.studentId === child?.studentId}
                className={`student-v4-dropdown-item${item.studentId === child?.studentId ? " is-selected" : ""}`}
                onClick={() => { selectChild(item.studentId); setOpen(false); }}>
                <span><strong>{item.fullName}</strong><small>{parentGradeName(item.gradeName)}</small></span>
              </button>
            ))}
            <Link className="student-v4-dropdown-item ph-add-child" to="/parent/link" onClick={() => setOpen(false)}>
              <span><strong><Plus aria-hidden="true" size={14} /> Liên kết thêm con</strong></span>
            </Link>
          </div>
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
  const { studentId, child } = useParentHome();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  // A new page always opens at the top, not wherever the list was scrolled to.
  useEffect(() => { document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }, [pathname]);
  // A lesson or assignment belongs to one child: when the parent picks another child, return to the list.
  const shownChild = useRef<number | null>(null);
  const here = useRef(pathname);
  here.current = pathname;
  const childId = child?.studentId ?? null;
  useEffect(() => {
    if (childId === null) return;
    if (shownChild.current !== null && shownChild.current !== childId) {
      const detail = /^\/parent\/(learning|assignments)\/[^/]+/.exec(here.current);
      if (detail) navigate(`/parent/${detail[1]}`, { replace: true });
    }
    shownChild.current = childId;
  }, [childId, navigate]);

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

  const activeKey = resolveParentTab(pathname);
  const active = PARENT_TABS[activeKey];

  return (
    <div className="tc-v4-root parent-v4">
      <header className="student-v4-header">
        <div className="student-v4-top">
          <div className="student-v4-left">
            <Link className="student-v4-brand" to="/parent"><CatemyAvatarSvg className="student-v4-brand-avatar" /><span className="student-v4-brand-name">CATEMY</span></Link>
            <nav className="student-v4-tabs" aria-label="Điều hướng phụ huynh">
              {ORDER.map((key) => {
                const tab = PARENT_TABS[key];
                const isActive = key === activeKey;
                return (
                  <Link key={key} to={tab.to} className={`student-v4-tab${isActive ? " is-active" : ""}`}
                    style={isActive ? { backgroundColor: tab.color } : undefined} aria-current={isActive ? "page" : undefined}>
                    {tab.icon}<span>{tab.label}</span>
                    {key === "assignments" && pending > 0 && <span className="ph-count" aria-label={`${pending} bài chưa xong`}>{pending}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="student-v4-right">
            <div className="student-headbar-actions">
              <ParentAccountMenu logout={logout} onOpen={() => setMenuOpen(false)} />
              <button className="headbar-logout" type="button" onClick={() => void logout()}><LogOut aria-hidden="true" size={18} /><span>Đăng xuất</span></button>
            </div>
            <button className="student-v4-menu-btn" type="button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}>
              {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
            </button>
          </div>
        </div>
        <nav className="student-v4-subnav" style={{ backgroundColor: active.color }} aria-label="Mục con phụ huynh">
          <div className="student-v4-subnav-inner">
            {active.subLinks.map((item) => (
              <Link key={item.to} to={item.to} className={`student-v4-sublink${item.match(pathname) ? " is-current" : ""}`}>{item.label}</Link>
            ))}
            <ChildMenu closeSignal={pathname} />
          </div>
        </nav>
        <div className={`student-v4-mobile-drawer${menuOpen ? " is-open" : ""}`}>
          {ORDER.map((key) => (
            <Link key={key} to={PARENT_TABS[key].to} className={`student-v4-mobile-tab ${PARENT_TABS[key].tone}`} onClick={() => setMenuOpen(false)}>
              {PARENT_TABS[key].icon}<span>{PARENT_TABS[key].label}</span>
              {key === "assignments" && pending > 0 && <span className="ph-count">{pending}</span>}
            </Link>
          ))}
          <Link to="/parent/account" className="student-v4-mobile-tab is-yellow" onClick={() => setMenuOpen(false)}><span>Tài khoản của tôi</span></Link>
        </div>
      </header>
      <div className="teacher-campus tc-v4 parent-home" data-ptab={activeKey}>
        <main><div id="page"><Outlet /></div></main>
      </div>
    </div>
  );
}

/** Parent workspace: Student V4 two-tier header, Teacher page theme. Routes render in the Outlet. */
export function ParentHomeLayout() {
  return <ParentHomeProvider><Shell /></ParentHomeProvider>;
}
