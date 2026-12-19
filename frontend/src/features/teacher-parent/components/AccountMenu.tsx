import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

export type AccountMenuItem = { to: string; label: string; icon: ReactNode };

/** Account dropdown for the Teacher and Parent headers, modelled on the Student avatar menu. */
export function AccountMenu({ label, initial, items, logout, onOpen }: {
  label: string;
  initial: string;
  items: AccountMenuItem[];
  logout: () => Promise<void> | void;
  onOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const entries = () => Array.from(panel.current?.querySelectorAll<HTMLElement>("a, button") ?? []);
  function focusAt(index: number) {
    const list = entries();
    if (list.length) list[((index % list.length) + list.length) % list.length]?.focus();
  }
  function toggle(next: boolean) {
    if (next) onOpen?.();
    setOpen(next);
  }
  function onTriggerKey(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const target = event.key === "ArrowUp" ? -1 : 0;
    if (!open) { toggle(true); requestAnimationFrame(() => focusAt(target)); } else focusAt(target);
  }
  function onMenuKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    const list = entries();
    const current = list.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") { event.preventDefault(); focusAt(current + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); focusAt(current <= 0 ? list.length - 1 : current - 1); }
    else if (event.key === "Home") { event.preventDefault(); focusAt(0); }
    else if (event.key === "End") { event.preventDefault(); focusAt(list.length - 1); }
  }

  return (
    <div className="tp-account-menu" ref={root}
      onBlur={(event) => { if (open && !root.current?.contains(event.relatedTarget as Node)) setOpen(false); }}>
      <button ref={trigger} type="button" className="tp-account-trigger" aria-label={label}
        aria-haspopup="menu" aria-expanded={open} aria-controls="tp-account-options"
        onKeyDown={onTriggerKey} onClick={() => toggle(!open)}>
        <span className="tp-account-avatar" aria-hidden="true">{initial}</span>
        <ChevronDown aria-hidden="true" size={16} />
      </button>
      {open && (
        <div ref={panel} id="tp-account-options" className="tp-account-options" aria-label={label} onKeyDown={onMenuKey}>
          {items.map((item) => (
            <Link key={item.to} to={item.to} onClick={() => setOpen(false)}>
              {item.icon}<span>{item.label}</span>
            </Link>
          ))}
          <button type="button" className="tp-account-logout" onClick={() => { setOpen(false); void logout(); }}>
            <LogOut aria-hidden="true" size={18} /><span>Đăng xuất</span>
          </button>
        </div>
      )}
    </div>
  );
}
