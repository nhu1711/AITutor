import type { ReactNode } from "react";

export const MASTERY: Record<string, { label: string; color: string }> = {
  MASTERED: { label: "Đã thành thạo", color: "#2fb47c" },
  NEARLY_MASTERED: { label: "Gần thành thạo", color: "#4f8ef7" },
  DEVELOPING: { label: "Đang phát triển", color: "#ff7a66" },
  NOT_STARTED: { label: "Chưa bắt đầu", color: "#c9c3d8" },
};
export const masteryOf = (level: string) => MASTERY[level] ?? { label: level, color: "#c9c3d8" };

export function MasteryPill({ level }: { level: string }) {
  return <span className={`ph-pill ${level}`}>{masteryOf(level).label}</span>;
}

/** Small progress ring; `value` is 0..1. */
export function Ring({ value, color, label }: { value: number; color: string; label?: string }) {
  const r = 18, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <svg className="ph-ring" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r={r} fill="none" stroke="#f1eef6" strokeWidth="5" />
      {v > 0 && <circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${c * v} ${c}`} transform="rotate(-90 22 22)" />}
      {label && <text x="22" y="26" textAnchor="middle" fontSize="11" fontWeight="900" fill="#30244f">{label}</text>}
    </svg>
  );
}

export type Slice = { label: string; value: number; color: string };

/** Donut with a legend; the legend carries the numbers so colour is never the only cue. */
export function Donut({ slices, center, caption, footer, size = 138 }: {
  slices: Slice[]; center: string; caption: string; footer?: ReactNode; size?: number;
}) {
  const r = 46, c = 2 * Math.PI * r;
  const total = slices.reduce((sum, item) => sum + item.value, 0);
  let offset = 0;
  return (
    <div className="ph-donut">
      <svg width={size} height={size} viewBox="0 0 120 120" role="img"
        aria-label={`${center} ${caption}. ${slices.map((s) => `${s.label}: ${s.value}`).join(", ")}`}>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#f3f0f8" strokeWidth="16" />
        {total > 0 && slices.filter((item) => item.value > 0).map((item) => {
          const length = (c * item.value) / total;
          const gap = slices.filter((s) => s.value > 0).length > 1 ? 3 : 0;
          const node = <circle key={item.label} className="seg" cx="60" cy="60" r={r} fill="none" stroke={item.color}
            strokeWidth="16" strokeDasharray={`${Math.max(length - gap, 0)} ${c}`} strokeDashoffset={-offset}
            transform="rotate(-90 60 60)" />;
          offset += length;
          return node;
        })}
        <text x="60" y="63" textAnchor="middle" fontSize="22" fontWeight="900" fill="#30244f">{center}</text>
        <text x="60" y="81" textAnchor="middle" fontSize="10" fontWeight="800" fill="#726e88">{caption}</text>
      </svg>
      <ul>
        {slices.map((item) => (
          <li key={item.label}><i style={{ background: item.color }} aria-hidden="true" />{item.label}<b>{item.value}</b></li>
        ))}
        {footer && <li className="ph-note">{footer}</li>}
      </ul>
    </div>
  );
}

export type BarDatum = { key: string; label: string; practice: number; assessment: number; title: string };

/** Stacked columns: practice (blue) under assessment (gold), with the total above each column. */
export function DayBars({ data }: { data: BarDatum[] }) {
  const max = Math.max(4, ...data.map((item) => item.practice + item.assessment));
  const columns = { gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`, "--gap": data.length > 14 ? "4px" : undefined } as React.CSSProperties;
  const height = 150;
  return (
    <>
      <div className="ph-bars" style={columns} role="img"
        aria-label={data.map((item) => `${item.title}: ${item.practice} luyện tập, ${item.assessment} đánh giá`).join("; ")}>
        {data.map((item) => {
          const total = item.practice + item.assessment;
          return (
            <div key={item.key} title={item.title}>
              {total > 0 && <em>{total}</em>}
              {item.practice > 0 && <b className={`p${item.assessment ? "" : " only"}`} style={{ height: (item.practice / max) * height }} />}
              {item.assessment > 0 && <b className={`a${item.practice ? "" : " only"}`} style={{ height: (item.assessment / max) * height }} />}
            </div>
          );
        })}
      </div>
      <div className="ph-days" style={columns} aria-hidden="true">
        {data.map((item, index) => <span key={item.key}>{data.length > 16 && index % 3 && index !== data.length - 1 ? "" : item.label}</span>)}
      </div>
    </>
  );
}

export type LinePoint = { key: string; label: string; value: number; level: string; title: string };

/** Score of each completed assessment (0..1), dot coloured by the Mastery level recorded at that time. */
export function MasteryLine({ points }: { points: LinePoint[] }) {
  const W = 520, H = 210, left = 40, right = 16, top = 14, bottom = 28;
  const x = (index: number) => points.length === 1 ? (left + W - right) / 2
    : left + (index * (W - left - right)) / (points.length - 1);
  const y = (value: number) => top + (1 - value) * (H - top - bottom);
  return (
    <svg className="ph-line" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={points.map((p) => `${p.title}: ${Math.round(p.value * 100)}%, ${masteryOf(p.level).label}`).join("; ")}>
      {[0, 0.5, 1].map((tick) => (
        <g key={tick}>
          <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} stroke="#eee9f5" strokeDasharray="4 6" />
          <text x={left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fontWeight="800" fill="#726e88">{tick * 100}%</text>
        </g>
      ))}
      {points.length > 1 && <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none"
        stroke="#e2602c" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map((p, i) => (
        <g key={p.key}>
          <circle cx={x(i)} cy={y(p.value)} r="7.5" fill="#fff" stroke={masteryOf(p.level).color} strokeWidth="4.5"><title>{p.title}</title></circle>
          <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="12" fontWeight="800" fill="#726e88">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}
