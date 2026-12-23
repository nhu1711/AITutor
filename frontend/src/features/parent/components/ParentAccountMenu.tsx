import { BarChart3, KeyRound, Link2, UserRound } from "lucide-react";
import { AccountMenu } from "../../teacher-parent/components";

const ITEMS = [
  { to: "/parent/account", label: "Thông tin cá nhân", icon: <UserRound aria-hidden="true" size={18} /> },
  { to: "/parent/learning", label: "Tiến độ của con", icon: <BarChart3 aria-hidden="true" size={18} /> },
  { to: "/parent/link", label: "Liên kết với con", icon: <Link2 aria-hidden="true" size={18} /> },
  { to: "/change-password", label: "Đổi mật khẩu", icon: <KeyRound aria-hidden="true" size={18} /> },
];

export function ParentAccountMenu({ logout, onOpen }: { logout: () => Promise<void>; onOpen?: () => void }) {
  return <AccountMenu label="Tài khoản phụ huynh" items={ITEMS} logout={logout} onOpen={onOpen} />;
}
