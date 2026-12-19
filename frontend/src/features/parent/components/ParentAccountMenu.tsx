import { useQuery } from "@tanstack/react-query";
import { BarChart3, KeyRound, UserRound } from "lucide-react";
import { authApi } from "../../auth/api/authApi";
import { AccountMenu } from "../../teacher-parent/components";

const ITEMS = [
  { to: "/parent/account", label: "Tài khoản của tôi", icon: <UserRound aria-hidden="true" size={18} /> },
  { to: "/parent", label: "Tiến độ của con", icon: <BarChart3 aria-hidden="true" size={18} /> },
  { to: "/change-password", label: "Đổi mật khẩu", icon: <KeyRound aria-hidden="true" size={18} /> },
];

export function ParentAccountMenu({ logout, onOpen }: { logout: () => Promise<void>; onOpen?: () => void }) {
  const me = useQuery({ queryKey: ["auth", "me"], queryFn: authApi.me, retry: false });
  const initial = me.data?.username.charAt(0) || "P";
  return <AccountMenu label="Tài khoản phụ huynh" initial={initial} items={ITEMS} logout={logout} onOpen={onOpen} />;
}
