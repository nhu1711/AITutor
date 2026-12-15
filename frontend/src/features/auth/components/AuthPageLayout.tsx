import type { PropsWithChildren, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  CatemyAvatarSvg,
  CatemyHeroSceneSvg,
  CatemyMiniCatSvg,
} from "../../../components/ui/CatemyMascot";
import "./authV4.css";

type AuthPageLayoutProps = PropsWithChildren<{
  eyebrow: string;
  title: string;
  description: string;
  footer?: ReactNode;
}>;

export function AuthPageLayout({
  eyebrow,
  title,
  description,
  footer,
  children,
}: AuthPageLayoutProps) {
  return (
    <main className="auth-page is-v4">
      <aside className="auth-showcase" aria-label="Giới thiệu Catemy">
        <Link className="auth-v4-brand" to="/login">
          <span className="auth-v4-brand-avatar" aria-hidden="true">
            <CatemyAvatarSvg />
          </span>
          <span className="auth-v4-brand-name">Catemy</span>
        </Link>

        <div className="auth-showcase-content">
          <p className="auth-showcase-eyebrow">
            HỌC MỖI NGÀY · TIẾN BỘ TỪNG BƯỚC
          </p>
          <CatemyHeroSceneSvg className="auth-v4-hero-art" />
          <h1>Trải nghiệm học tập thật vui cùng Catemy.</h1>
          <div className="auth-showcase-points">
            <div className="auth-v4-point">
              <CatemyMiniCatSvg variant="yellow" className="auth-v4-point-cat" />
              <div>
                <strong>Học dễ hiểu</strong>
                <span>Hướng dẫn từng bước</span>
              </div>
            </div>
            <div className="auth-v4-point">
              <CatemyMiniCatSvg variant="blue" className="auth-v4-point-cat" />
              <div>
                <strong>Tiến bộ rõ ràng</strong>
                <span>Luyện tập cùng AI Tutor</span>
              </div>
            </div>
          </div>
        </div>

        <p className="auth-showcase-footer">
          Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor
        </p>
      </aside>

      <section className="auth-content" aria-labelledby="auth-page-title">
        <Link className="auth-v4-brand auth-v4-brand--mobile" to="/login">
          <span className="auth-v4-brand-avatar" aria-hidden="true">
            <CatemyAvatarSvg />
          </span>
          <span className="auth-v4-brand-name">Catemy</span>
        </Link>
        <div className="auth-card">
          <header className="auth-card-header">
            <p className="auth-kicker">{eyebrow}</p>
            <h1 id="auth-page-title">{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer && <footer className="auth-card-footer">{footer}</footer>}
        </div>
      </section>
    </main>
  );
}
