import { Navigate } from "react-router-dom";
import { useAuth } from "../app/auth";
import type { Role } from "../types/catalog";
import type { PropsWithChildren } from "react";
export function RoleGuard({
  role,
  children,
}: PropsWithChildren<{ role: Role }>) {
  const { isRestoringSession, role: current } = useAuth();

  if (isRestoringSession) {
    return (
      <main className="auth-session-loading" aria-live="polite">
        Đang khôi phục phiên đăng nhập...
      </main>
    );
  }

  return current === role ? <>{children}</> : <Navigate to="/login" replace />;
}
