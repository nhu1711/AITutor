import { useState } from "react";
import { errorTone } from "../campus/supportErrors";

export type ErrorCount = { code: string; name: string; count: number };

const VISIBLE = 5;

/** The errors a student makes, most frequent first, as bars. Tap one to list only the exercises with that error. */
export function SupportErrorBars({ errors, selected, onSelect }: { errors: ErrorCount[]; selected: string | null; onSelect: (code: string | null) => void }) {
  const [expanded, setExpanded] = useState(false);
  const ranked = [...errors].sort((a, b) => b.count - a.count);
  const max = ranked[0]?.count ?? 1;
  const shown = expanded ? ranked : ranked.slice(0, VISIBLE);
  return <section className="tv4-panel" aria-label="Lỗi hay gặp">
    <div className="tv4-panel-head"><h2>Lỗi hay gặp</h2>
      {selected && <button type="button" className="tv4-link" onClick={() => onSelect(null)}>Bỏ lọc</button>}</div>
    <ul className="tv4-eb">{shown.map((item) => {
      const tone = errorTone(item.code);
      return <li key={item.code}><button type="button" aria-pressed={selected === item.code} onClick={() => onSelect(selected === item.code ? null : item.code)}>
        <span className="tv4-eb-name">{item.name}</span>
        <span className="tv4-eb-track"><i style={{ width: `${Math.max(6, item.count / max * 100)}%`, background: tone.fg }} /></span>
        <b>{item.count}</b>
      </button></li>;
    })}</ul>
    {ranked.length > VISIBLE && <button type="button" className="tv4-link" onClick={() => setExpanded((open) => !open)}>
      {expanded ? "Thu gọn" : `Xem thêm ${ranked.length - VISIBLE} loại lỗi`}</button>}
  </section>;
}
