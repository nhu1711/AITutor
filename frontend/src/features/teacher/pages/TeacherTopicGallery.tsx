import "../../learning/pages/studentHomeV4.css";
const CARD_PALETTES = [
  { bg: "#00d67d", kind: "count" },
  { bg: "#ff3d00", kind: "compare" },
  { bg: "#6c8cff", kind: "add" },
  { bg: "#ff477e", kind: "sub" },
  { bg: "#00c4d4", kind: "shapes" },
] as const;

function TopicCardArt({ kind }: { kind: (typeof CARD_PALETTES)[number]["kind"] }) {
  if (kind === "count") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <circle cx="52" cy="88" r="38" fill="#ffe600" />
        <g stroke="#ffe600" strokeWidth="5" strokeLinecap="round">
          <line x1="52" y1="38" x2="46" y2="10" />
          <line x1="82" y1="54" x2="108" y2="26" />
          <line x1="20" y1="58" x2="4" y2="34" />
          <line x1="94" y1="82" x2="128" y2="74" />
        </g>
        <g stroke="#7c00ff" strokeWidth="3" strokeLinecap="round">
          <line x1="58" y1="36" x2="54" y2="12" />
          <line x1="88" y1="58" x2="114" y2="32" />
        </g>
        <circle cx="145" cy="95" r="26" fill="#ff2e4c" />
        <circle cx="108" cy="120" r="22" fill="#ff2e4c" />
        <path d="M145 69 Q153 56 164 60" stroke="#14532d" strokeWidth="4" fill="none" />
        <text x="116" y="52" fill="#ffffff" fontSize="34" fontWeight="900">
          1 2 3
        </text>
      </svg>
    );
  }
  if (kind === "compare") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <path d="M110 15 Q160 40 190 120 L200 200 L95 200 Z" fill="#7c00ff" />
        <circle cx="62" cy="74" r="34" fill="#ffe01b" />
        <text x="48" y="88" fill="#1b2559" fontSize="42" fontWeight="900">
          &gt;
        </text>
        <circle cx="142" cy="78" r="30" fill="#00e5ff" />
        <text x="129" y="92" fill="#1b2559" fontSize="40" fontWeight="900">
          &lt;
        </text>
        <path
          d="M18 110 Q38 125 22 142"
          stroke="#ffe01b"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "add") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <rect x="24" y="86" width="38" height="38" rx="6" fill="#ffe01b" />
        <rect x="24" y="42" width="38" height="38" rx="6" fill="#ff85e1" />
        <text x="76" y="102" fill="#ffffff" fontSize="48" fontWeight="900">
          +
        </text>
        <rect x="124" y="64" width="44" height="44" rx="6" fill="#00e8a5" />
        <circle cx="164" cy="36" r="14" fill="#ff85e1" />
      </svg>
    );
  }
  if (kind === "sub") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <ellipse cx="64" cy="70" rx="28" ry="34" fill="#ffe01b" />
        <ellipse cx="128" cy="64" rx="26" ry="32" fill="#00e5ff" />
        <rect x="74" y="102" width="52" height="14" rx="7" fill="#ffffff" />
        <line x1="64" y1="104" x2="60" y2="144" stroke="#ffffff" strokeWidth="3" />
        <line x1="128" y1="96" x2="132" y2="140" stroke="#ffffff" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
      <polygon points="62,28 106,110 18,110" fill="#ffe01b" />
      <circle cx="144" cy="62" r="32" fill="#ff3d00" />
      <rect
        x="108"
        y="88"
        width="48"
        height="48"
        rx="6"
        fill="#7c00ff"
        transform="rotate(12 132 112)"
      />
    </svg>
  );
}

export function TeacherTopicGallery({ topics, title = "Kho học liệu", onSelect }: { topics: string[]; title?: string; onSelect: (topic: string) => void }) {
  return <section className="shv4-band shv4-band--violet tc-library-topic-gallery"><div className="shv4-container"><div className="shv4-band-head"><h2 className="shv4-band-title">{title}</h2><div className="shv4-band-underline"/></div><div className="shv4-topic-grid">{topics.map((topic, index) => { const palette = CARD_PALETTES[index % CARD_PALETTES.length]; return <button type="button" key={topic} className="shv4-tate-card" style={{ background: palette.bg }} onClick={() => onSelect(topic)}><TopicCardArt kind={palette.kind}/><span className="shv4-tate-pill">{topic}</span></button>; })}</div></div></section>;
}
