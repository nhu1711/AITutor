import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, KeyRound, Mail, ShieldAlert, UserRound, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { ParentLayout } from "../../../components/layout/Layouts";
import { authApi } from "../../auth/api/authApi";
import { parentApi } from "../api/parentApi";
import { dateLabel, errorMessage } from "./parentFormat";
import "../../teacher-parent/components";
import "./parentDashboard.css";

const STATUS: Record<string, string> = { ACTIVE: "Đang hoạt động", LOCKED: "Đã khóa", DISABLED: "Đã vô hiệu hóa" };

/** View-only account page for a parent (no profile-update API exists yet). */
export function ParentAccountPage() {
  const me = useQuery({ queryKey: ["auth", "me"], queryFn: authApi.me });
  const children = useQuery({ queryKey: ["parent", "children"], queryFn: parentApi.children });
  const profile = me.data;

  return (
    <ParentLayout>
      <div className="pp-page pp-account">
        <header className="pp-hero">
          <div>
            <p className="pp-eyebrow">Không gian phụ huynh</p>
            <h1>Tài khoản của tôi</h1>
            <p className="pp-muted">Thông tin đăng nhập và các tài khoản học sinh đã liên kết với bạn.</p>
          </div>
        </header>

        <section className="pp-card" aria-labelledby="pp-account-info">
          <h2 id="pp-account-info">Thông tin tài khoản</h2>
          {me.isPending ? <p className="pp-muted">Đang tải thông tin…</p>
            : me.error ? <p role="alert">{errorMessage(me.error)}</p>
            : profile && (
              <div className="pp-account-head">
                <span className="pp-account-avatar" aria-hidden="true">{profile.username.charAt(0)}</span>
                <dl className="pp-account-fields">
                  <div><dt><UserRound aria-hidden="true" size={16} />Tên đăng nhập</dt><dd>{profile.username}</dd></div>
                  <div><dt><Mail aria-hidden="true" size={16} />Email</dt><dd>{profile.email}</dd></div>
                  <div><dt><Users aria-hidden="true" size={16} />Vai trò</dt><dd>Phụ huynh</dd></div>
                  <div><dt>{profile.emailVerified ? <BadgeCheck aria-hidden="true" size={16} /> : <ShieldAlert aria-hidden="true" size={16} />}Trạng thái</dt>
                    <dd>{STATUS[profile.status] ?? profile.status}{profile.emailVerified ? " · Email đã xác minh" : " · Email chưa xác minh"}</dd></div>
                </dl>
              </div>
            )}
          <p className="pp-muted pp-account-note">Hiện chưa hỗ trợ đổi tên đăng nhập hoặc email trong ứng dụng.</p>
        </section>

        <section className="pp-card" aria-labelledby="pp-account-children">
          <div className="pp-account-row">
            <h2 id="pp-account-children">Con đã liên kết</h2>
            <Link className="tp-btn is-ghost" to="/parent">Xem tiến độ học tập</Link>
          </div>
          {children.isPending ? <p className="pp-muted">Đang tải danh sách…</p>
            : children.error ? <p role="alert">{errorMessage(children.error)}</p>
            : children.data.length === 0 ? (
              <p className="pp-muted">Chưa có tài khoản học sinh được liên kết. <Link to="/parent">Liên kết ngay</Link></p>
            ) : (
              <ul className="pp-account-children">
                {children.data.map((child) => (
                  <li key={child.studentId}>
                    <span className="pp-account-child-avatar" aria-hidden="true">{child.fullName.charAt(0)}</span>
                    <span><strong>{child.fullName}</strong><small>{child.gradeName} · Liên kết ngày {dateLabel(child.linkedAt)}</small></span>
                  </li>
                ))}
              </ul>
            )}
        </section>

        <section className="pp-card" aria-labelledby="pp-account-security">
          <h2 id="pp-account-security">Bảo mật</h2>
          <div className="pp-account-row">
            <p className="pp-muted">Nên đổi mật khẩu định kỳ và không chia sẻ mật khẩu cho con.</p>
            <Link className="tp-btn is-primary pp-account-btn" to="/change-password"><KeyRound aria-hidden="true" size={16} />Đổi mật khẩu</Link>
          </div>
        </section>
      </div>
    </ParentLayout>
  );
}
