import { useEffect, useRef, useState } from "react";
import { BarChart3, ClipboardList, LogOut, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export function StudentAvatarMenu({ logout }: { logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <div className="student-avatar-menu" ref={root}>
    <button ref={trigger} className="student-avatar-trigger" type="button" aria-label="Hồ sơ của em" aria-expanded={open} aria-controls="student-avatar-options" onClick={() => setOpen((value) => !value)}><UserRound aria-hidden="true" size={22} /></button>
    {open ? <div id="student-avatar-options" className="student-avatar-options" aria-label="Hồ sơ học sinh">
      <Link to="/student/profile/info" onClick={() => setOpen(false)}><UserRound aria-hidden="true" size={18} /> Thông tin cá nhân</Link>
      <Link to="/student/profile/results" onClick={() => setOpen(false)}><ClipboardList aria-hidden="true" size={18} /> Kết quả bài làm</Link>
      <Link to="/student/profile/progress" onClick={() => setOpen(false)}><BarChart3 aria-hidden="true" size={18} /> Tiến độ học tập</Link>
      <button type="button" className="student-avatar-logout" onClick={() => { setOpen(false); void logout(); }}><LogOut aria-hidden="true" size={18} /> Đăng xuất</button>
    </div> : null}
  </div>;
}
