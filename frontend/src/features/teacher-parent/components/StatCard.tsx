import type { ReactNode } from "react";

type StatCardProps = {
  label: string;
  /** null means there is no recorded data yet; it is shown as "Chưa có", never as 0. */
  value: number | string | null;
  suffix?: string;
  hint?: ReactNode;
  tone?: "default" | "brand" | "warning";
};

export function StatCard({ label, value, suffix, hint, tone = "default" }: StatCardProps) {
  const empty = value === null;
  return (
    <div className={`tp-stat is-${tone}`}>
      <span className="tp-stat-label">{label}</span>
      <strong className={`tp-stat-value ${empty ? "is-empty" : ""}`}>
        {empty ? "Chưa có" : value}
        {!empty && suffix && <small>{suffix}</small>}
      </strong>
      {hint && <span className="tp-stat-hint">{hint}</span>}
    </div>
  );
}
