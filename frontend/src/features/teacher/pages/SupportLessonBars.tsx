import { useState } from "react";

export type LessonCount = { key: number; name: string; count: number };

const VISIBLE = 5;

/** The lessons a student has wrong questions in, most first, as bars. Tap one to list only that lesson's questions. */
export function SupportLessonBars({ lessons, selected, onSelect }: { lessons: LessonCount[]; selected: number | null; onSelect: (key: number | null) => void }) {
  const [expanded, setExpanded] = useState(false);
  const ranked = lessons.slice().sort((a, b) => b.count - a.count);
  const max = ranked[0]?.count ?? 1;
  const shown = expanded ? ranked : ranked.slice(0, VISIBLE);
  return <section className="tv4-panel" aria-label="Bài cần ôn">
    <div className="tv4-panel-head"><h2>Bài cần ôn</h2>
      {selected !== null && <button type="button" className="tv4-link" onClick={() => onSelect(null)}>Bỏ lọc</button>}</div>
    <ul className="tv4-eb">{shown.map((item) => <li key={item.key}>
      <button type="button" aria-pressed={selected === item.key} onClick={() => onSelect(selected === item.key ? null : item.key)}>
        <span className="tv4-eb-name">{item.name}</span>
        <span className="tv4-eb-track"><i style={{ width: `${Math.max(6, item.count / max * 100)}%` }} /></span>
        <b>{item.count}</b>
      </button></li>)}</ul>
    {ranked.length > VISIBLE && <button type="button" className="tv4-link" onClick={() => setExpanded((open) => !open)}>
      {expanded ? "Thu gọn" : `Xem thêm ${ranked.length - VISIBLE} bài`}</button>}
  </section>;
}
