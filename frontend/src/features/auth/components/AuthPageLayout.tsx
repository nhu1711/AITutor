import type { PropsWithChildren, ReactNode } from "react";
import { Link } from "react-router-dom";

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
    <main className="auth-page">
      <aside className="auth-showcase" aria-label="Giới thiệu Catemy">
        <Link className="auth-brand auth-brand--light" to="/login">
          <img
            className="brand-logo"
            src="/images/catemy-logov2.png"
            alt="Catemy"
          />
        </Link>

        <div className="auth-showcase-content">
          <p className="auth-showcase-eyebrow">
            HỌC MỖI NGÀY, TIẾN BỘ TỪNG BƯỚC
          </p>
          <h1>Không gian học tập an toàn cho mỗi em.</h1>
          <p>
            Theo dõi bài học, luyện tập và nhận hướng dẫn phù hợp với nhịp học
            của riêng bạn.
          </p>
          <div className="auth-showcase-points">
            <div>
              <strong>Học dễ hiểu</strong>
              <span>Nội dung rõ ràng, từng bước nhỏ.</span>
            </div>
            <div>
              <strong>Tiến bộ rõ ràng</strong>
              <span>Phù hợp cho học sinh và giáo viên.</span>
            </div>
          </div>
        </div>

        <p className="auth-showcase-footer">
          Catemy · Nền tảng học tập dành cho bạn
        </p>
      </aside>

      <section className="auth-content" aria-labelledby="auth-page-title">
        <Link className="auth-brand auth-brand--mobile" to="/login">
          <img
            className="brand-logo"
            src="/images/catemy-logov2.png"
            alt="Catemy"
          />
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
