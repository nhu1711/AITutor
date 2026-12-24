import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, KeyRound, Mail, ShieldAlert, UserRound, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { authApi } from "../../auth/api/authApi";
import { parentApi } from "../api/parentApi";
import { ParentPageHeader } from "../home/ParentPageHeader";
import { dateLabel, errorMessage, parentGradeName } from "./parentFormat";

const STATUS: Record<string, string> = { ACTIVE: "Đang hoạt động", LOCKED: "Đã khóa", DISABLED: "Đã vô hiệu hóa" };

/** View-only account page for a parent (no profile-update API exists yet). Renders inside ParentHomeLayout. */
export function ParentAccountPage() {
  const me = useQuery({ queryKey: ["auth", "me"], queryFn: authApi.me });
  const children = useQuery({ queryKey: ["parent", "children"], queryFn: parentApi.children });
  const profile = me.data;

  return (
    <div className="tc-stack">
      <ParentPageHeader tag="GIA ĐÌNH" title="Tài khoản của tôi" seed={5} />
      <section className="panel" aria-labelledby="ph-account-info">
        <div className="panelTitle"><h2 id="ph-account-info"><span className="sectionName"><UserRound aria-hidden="true" size={22} />Thông tin tài khoản</span></h2></div>
        {me.isPending ? <p className="muted">Đang tải thông tin…</p>
          : me.error ? <p role="alert">{errorMessage(me.error)}</p>
          : profile && (
            <dl className="ph-facts">
              <div><dt><UserRound aria-hidden="true" size={14} /> Tên đăng nhập</dt><dd>{profile.username}</dd></div>
              <div><dt><Mail aria-hidden="true" size={14} /> Email</dt><dd>{profile.email}</dd></div>
              <div><dt><Users aria-hidden="true" size={14} /> Vai trò</dt><dd>Phụ huynh</dd></div>
              <div><dt>{profile.emailVerified ? <BadgeCheck aria-hidden="true" size={14} /> : <ShieldAlert aria-hidden="true" size={14} />} Trạng thái</dt>
                <dd>{STATUS[profile.status] ?? profile.status}{profile.emailVerified ? " · Email đã xác minh" : " · Email chưa xác minh"}</dd></div>
            </dl>
          )}
        <p className="ph-note" style={{ marginTop: 14 }}>Nếu cần đổi email hoặc tên đăng nhập, phụ huynh vui lòng liên hệ nhà trường.</p>
      </section>

      <section className="panel" aria-labelledby="ph-account-children">
        <div className="panelTitle spread">
          <h2 id="ph-account-children"><span className="sectionName"><Sticker name="kids" />Con đã liên kết</span></h2>
          <Link className="link" to="/parent/link">Quản lý liên kết</Link>
        </div>
        {children.isPending ? <p className="muted">Đang tải danh sách…</p>
          : children.error ? <p role="alert">{errorMessage(children.error)}</p>
          : children.data.length === 0 ? (
            <p className="ph-empty">Chưa có tài khoản học sinh được liên kết. <Link to="/parent/link">Liên kết ngay</Link></p>
          ) : children.data.map((child) => (
            <div className="ph-row" key={child.studentId}>
              <span className="avatar gold" aria-hidden="true">{child.fullName.trim().split(/\s+/).slice(-1)[0]?.charAt(0)}</span>
              <div className="grow"><b>{child.fullName}</b><small>{parentGradeName(child.gradeName)} · Liên kết ngày {dateLabel(child.linkedAt)}</small>
                {child.gradeName === "Chưa gán khối" && <small className="ph-grade-note">Nếu con đã vào lớp, vui lòng nhờ giáo viên cập nhật khối lớp.</small>}
              </div>
            </div>
          ))}
      </section>

      <section className="panel" aria-labelledby="ph-account-security">
        <div className="panelTitle spread">
          <h2 id="ph-account-security"><span className="sectionName"><KeyRound aria-hidden="true" size={22} />Bảo mật</span></h2>
          <Link className="btn primary" to="/change-password"><KeyRound aria-hidden="true" size={16} />Đổi mật khẩu</Link>
        </div>
        <p className="ph-note">Nên đổi mật khẩu định kỳ và không chia sẻ mật khẩu cho con.</p>
      </section>
    </div>
  );
}
