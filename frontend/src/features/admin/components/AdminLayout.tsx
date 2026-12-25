import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import { adminAuthApi } from "../api/adminAuthApi";
import "../pages/admin.css";

export type AdminSession = {
  id: number;
  email: string;
  role: "ADMIN";
};

const AdminSessionContext = createContext<AdminSession | null>(null);

export function useAdminSession() {
  return useContext(AdminSessionContext);
}

export function AdminLayoutRoute() {
  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}

export function AdminLayout({ children }: PropsWithChildren) {
  const parentSession = useContext(AdminSessionContext);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ["admin", "auth", "me"],
    queryFn: () => adminAuthApi.me(),
    enabled: !parentSession,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (!parentSession && sessionQuery.isError) {
      navigate("/admin/login", { replace: true });
    }
  }, [parentSession, sessionQuery.isError, navigate]);

  // If already rendered inside persistent AdminLayoutRoute, render page content directly without remounting sidebar.
  if (parentSession) {
    return <>{children}</>;
  }

  async function logout() {
    await adminAuthApi.logout();
    queryClient.removeQueries({ queryKey: ["admin", "auth", "me"] });
    navigate("/admin/login", { replace: true });
  }

  const session = sessionQuery.data ?? null;

  if (!session) {
    return (
      <main className="auth-session-loading">
        Đang kiểm tra phiên quản trị…
      </main>
    );
  }

  return (
    <AdminSessionContext.Provider value={session}>
      <div className="admin-shell">
        <header className="admin-mobile-bar">
          <div className="admin-brand">
            <span className="admin-brand-mark" aria-label="Catemy Quản trị">
              <CatemyAvatarSvg className="admin-brand-logo" aria-hidden="true" />
              <span className="admin-brand-name">CATEMY</span>
            </span>
            <span className="admin-mfa-badge">
              <ShieldCheck aria-hidden="true" size={14} />
              MFA
            </span>
          </div>
          <button
            type="button"
            className="admin-menu-toggle"
            aria-label={sidebarOpen ? "Đóng menu quản trị" : "Mở menu quản trị"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </header>

        {sidebarOpen && (
          <div
            className="admin-sidebar-backdrop"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`admin-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <div className="admin-sidebar-top">
            <div className="admin-brand">
              <span className="admin-brand-mark" aria-label="Catemy Quản trị">
                <CatemyAvatarSvg className="admin-brand-logo" aria-hidden="true" />
                <span className="admin-brand-name">CATEMY</span>
              </span>
              <span className="admin-mfa-badge">
                <ShieldCheck aria-hidden="true" size={13} />
                ADMIN · MFA
              </span>
            </div>
            <button
              type="button"
              className="admin-sidebar-close"
              aria-label="Đóng thanh điều hướng"
              onClick={() => setSidebarOpen(false)}
            >
              <X aria-hidden="true" size={18} />
            </button>
          </div>

          <nav aria-label="Điều hướng quản trị" className="admin-sidebar-nav">
            <p className="admin-nav-group-label">Hệ thống</p>
            <NavLink
              end
              to="/admin"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <LayoutDashboard aria-hidden="true" size={17} />
              <span>Tổng quan</span>
            </NavLink>
            <NavLink
              to="/admin/users"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Users aria-hidden="true" size={17} />
              <span>Tài khoản</span>
            </NavLink>
            <NavLink
              to="/admin/audit-logs"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <ScrollText aria-hidden="true" size={17} />
              <span>Nhật ký</span>
            </NavLink>

            <p className="admin-nav-group-label">Nội dung &amp; Vận hành</p>
            <NavLink
              to="/admin/curriculum"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <BookOpen aria-hidden="true" size={17} />
              <span>Chương trình</span>
            </NavLink>
            <NavLink
              to="/admin/materials"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <FileText aria-hidden="true" size={17} />
              <span>Học liệu</span>
            </NavLink>
            <NavLink
              to="/admin/exercises"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Layers aria-hidden="true" size={17} />
              <span>Bài tập</span>
            </NavLink>
            <NavLink
              to="/admin/errors"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <AlertTriangle aria-hidden="true" size={17} />
              <span>Danh mục lỗi</span>
            </NavLink>
            <NavLink
              to="/admin/assessment-sets"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <ClipboardCheck aria-hidden="true" size={17} />
              <span>Bộ đề đánh giá</span>
            </NavLink>
            <NavLink
              to="/admin/ai-tutor-config"
              className={({ isActive }) => `admin-nav-link ${isActive ? "is-active" : ""}`}
              onClick={() => setSidebarOpen(false)}
            >
              <Bot aria-hidden="true" size={17} />
              <span>AI Tutor</span>
            </NavLink>
          </nav>

          <div className="admin-sidebar-footer">
            <div className="admin-account-card">
              <small>Đang đăng nhập</small>
              <strong title={session.email}>{session.email}</strong>
            </div>
            <button type="button" className="admin-logout-btn" onClick={logout}>
              <LogOut aria-hidden="true" size={17} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </aside>

        <div className="admin-main">
          <main className="admin-content">{children}</main>
        </div>
      </div>
    </AdminSessionContext.Provider>
  );
}
