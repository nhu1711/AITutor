import type { PropsWithChildren, ReactNode } from "react";
import { LoginScene } from "../login-scene/LoginScene";
import "../login-scene/catemyPanel.css";

type AuthPageLayoutProps = PropsWithChildren<{
  eyebrow: string;
  title: string;
  description: string;
  footer?: ReactNode;
}>;

/**
 * Account pages (register, email verification, password reset and change) share the Catemy login
 * scene with a flexible card. UI only: every form inside keeps its own logic and API calls.
 */
export function AuthPageLayout({ eyebrow, title, description, footer, children }: AuthPageLayoutProps) {
  return (
    <LoginScene variant="panel" label={title}>
      <div className="cl-panel-wrap">
        <span className="cl-panel-ear is-left" aria-hidden="true" />
        <span className="cl-panel-ear is-right" aria-hidden="true" />
        <div className="cl-panel">
        <header className="cl-panel-header">
          <p className="cl-panel-kicker">{eyebrow}</p>
          <h1 id="auth-page-title">{title}</h1>
          <p>{description}</p>
        </header>
        {children}
        {footer && <footer className="cl-panel-footer">{footer}</footer>}
        </div>
      </div>
    </LoginScene>
  );
}
