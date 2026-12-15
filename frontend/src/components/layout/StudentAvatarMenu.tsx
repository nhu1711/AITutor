import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { BarChart3, ClipboardList, Link2, LogOut, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { CatemyAvatarSvg } from "../ui/CatemyMascot";

export function StudentAvatarMenu({
  logout,
  onOpen,
}: {
  logout: () => Promise<void>;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function menuItems() {
    return Array.from(
      panel.current?.querySelectorAll<HTMLElement>("a, button") ?? [],
    );
  }

  function focusItem(index: number) {
    const items = menuItems();
    if (!items.length) return;
    const bounded = ((index % items.length) + items.length) % items.length;
    items[bounded]?.focus();
  }

  function handleTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        onOpen?.();
        setOpen(true);
        requestAnimationFrame(() =>
          focusItem(event.key === "ArrowUp" ? -1 : 0),
        );
      } else {
        focusItem(event.key === "ArrowUp" ? -1 : 0);
      }
    }
  }

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = menuItems();
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusItem(current + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusItem(current <= 0 ? items.length - 1 : current - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusItem(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusItem(items.length - 1);
    }
  }

  return (
    <div
      className="student-avatar-menu"
      ref={root}
      onBlur={(event) => {
        if (open && !root.current?.contains(event.relatedTarget as Node)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={trigger}
        className="student-avatar-trigger"
        type="button"
        aria-label="Hồ sơ của em"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="student-avatar-options"
        onKeyDown={handleTriggerKeyDown}
        onClick={() => {
          setOpen((value) => {
            const next = !value;
            if (next) onOpen?.();
            return next;
          });
        }}
      >
        <CatemyAvatarSvg className="student-avatar-cat-svg" />
      </button>
      {open ? (
        <div
          ref={panel}
          id="student-avatar-options"
          className="student-avatar-options"
          aria-label="Hồ sơ học sinh"
          onKeyDown={handleMenuKeyDown}
        >
          <Link to="/student/profile/info" onClick={() => setOpen(false)}>
            <UserRound aria-hidden="true" size={18} />
            <span>Thông tin cá nhân</span>
          </Link>
          <Link to="/student/profile/results" onClick={() => setOpen(false)}>
            <ClipboardList aria-hidden="true" size={18} />
            <span>Kết quả bài làm</span>
          </Link>
          <Link to="/student/profile/progress" onClick={() => setOpen(false)}>
            <BarChart3 aria-hidden="true" size={18} />
            <span>Tiến độ học tập</span>
          </Link>
          <Link to="/student/parent-link" onClick={() => setOpen(false)}>
            <Link2 aria-hidden="true" size={18} />
            <span>Liên kết phụ huynh</span>
          </Link>
          <button
            type="button"
            className="student-avatar-logout"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            <LogOut aria-hidden="true" size={18} />
            <span>Đăng xuất</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
