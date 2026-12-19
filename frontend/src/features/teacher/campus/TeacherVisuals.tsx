import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./teacherVisuals.css";

export function stripSkillCode(title: string) {
  return title.replace(/\s*\([A-Z]{2,5}-\d{2}\)\s*$/, "").trim();
}

type Segment = { label: string; value: number; color: string };

function DataTable({ rows }: { rows: Segment[] }) {
  return <table className="tc-sr-only"><caption>Số liệu biểu đồ</caption><tbody>
    {rows.map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>{row.value}</td></tr>)}
  </tbody></table>;
}

export function DonutChart({ rows, totalLabel = "Tổng", size = 144 }: { rows: Segment[]; totalLabel?: string; size?: number }) {
  const data = rows.filter((row) => row.value > 0).slice(0, 4);
  const total = data.reduce((sum, row) => sum + row.value, 0);
  if (!total) return null;
  let offset = 0;
  const stops = data.map((row) => {
    const start = offset;
    offset += row.value / total * 100;
    return `${row.color} ${start}% ${offset}%`;
  });
  const label = data.map((row) => `${row.label}: ${row.value}`).join(", ");
  return <div className="tc-donut-wrap">
    <div className="tc-donut" role="img" aria-label={`${totalLabel} ${total}. ${label}`} style={{ width: size, height: size, background: `conic-gradient(${stops.join(", ")})` }}>
      <span><small>{totalLabel}</small><strong>{total}</strong></span>
    </div>
    <ul className="tc-chart-legend" aria-hidden="true">{data.map((row) => <li key={row.label}><i style={{ background: row.color }} />{row.label}<b>{row.value}</b></li>)}</ul>
    <DataTable rows={data} />
  </div>;
}

export function StackedBar({ rows, label }: { rows: Segment[]; label: string }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (!total) return null;
  return <div className="tc-stacked-wrap">
    <div className="tc-stacked" role="img" aria-label={`${label}. ${rows.map((row) => `${row.label}: ${row.value}`).join(", ")}`}>
      {rows.filter((row) => row.value > 0).map((row) => <span key={row.label} style={{ width: `${row.value / total * 100}%`, background: row.color }} />)}
    </div>
    <div className="tc-stacked-labels" aria-hidden="true">{rows.map((row) => <span key={row.label}><i style={{ background: row.color }} />{row.label} <b>{row.value}</b></span>)}</div>
    <DataTable rows={rows} />
  </div>;
}

export function BarList({ rows, label, max }: { rows: Segment[]; label: string; max?: number }) {
  if (!rows.length) return null;
  const ceiling = max ?? Math.max(...rows.map((row) => row.value), 1);
  return <div className="tc-barlist-wrap"><div className="tc-barlist" role="img" aria-label={`${label}. ${rows.map((row) => `${row.label}: ${row.value}`).join(", ")}`}>
    {rows.map((row) => <div className="tc-barlist-row" key={row.label} aria-hidden="true">
      <span>{row.label}</span><div><i style={{ width: `${Math.min(row.value / ceiling * 100, 100)}%`, background: row.color }} /></div><b>{row.value}</b>
    </div>)}
    </div>
    <DataTable rows={rows} />
  </div>;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.length > 1 ? parts.at(-2)?.[0] : "") + (parts.at(-1)?.[0] ?? "?")).toLocaleUpperCase("vi-VN");
}

export function AvatarStack({ names, label = "Học sinh" }: { names: string[]; label?: string }) {
  return <div className="tc-avatar-stack" aria-label={`${label}: ${names.join(", ")}`}>
    {names.slice(0, 5).map((name, index) => <span key={`${name}-${index}`} title={name} aria-hidden="true">{initials(name)}</span>)}
    {names.length > 5 && <span aria-hidden="true">+{names.length - 5}</span>}
  </div>;
}

export function Paginator({ shown, total, onMore, step = 10 }: { shown: number; total: number; onMore: () => void; step?: number }) {
  if (shown >= total) return null;
  return <button type="button" className="tc-more" onClick={onMore}>Xem thêm {Math.min(step, total - shown)} mục</button>;
}

export function Drawer({ title, open, onClose, children, footer }: { title: string; open: boolean; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { closeRef.current(); return; }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')];
      const first = focusable[0]; const last = focusable.at(-1);
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", keydown); returnFocus.current?.focus(); };
  }, [open]);
  if (!open) return null;
  return createPortal(<div className="teacher-campus tc-drawer-layer">
    <div className="tc-drawer-scrim" onClick={onClose} aria-hidden="true" />
    <aside className="tc-drawer" ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header><h2 id={titleId}>{title}</h2><button type="button" onClick={onClose} aria-label="Đóng">×</button></header>
      <div className="tc-drawer-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </aside>
  </div>, document.body);
}
