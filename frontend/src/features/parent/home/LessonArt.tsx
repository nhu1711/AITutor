import { Star } from "lucide-react";
import { Link } from "react-router-dom";
import { CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";
import type { ParentSkillProgress } from "../../../types/parent";
import { artKind, learnState, lessonCat, lessonLine, lessonName, type ArtKind, type ArtSlot, type ArtSlots } from "./learning";

/** Card colours and illustrations are the topic cards of the Teacher library (and Student home), chosen by the topic's place in the curriculum. */
export const ART_COLOR: Record<ArtKind, string> = {
  count: "#00d67d", compare: "#ff3d00", add: "#6c8cff", sub: "#ff477e", shapes: "#00c4d4",
};

export function LessonArt({ kind }: { kind: ArtKind }) {
  const svg = { viewBox: "0 0 200 200", className: "ph-art-svg", "aria-hidden": true } as const;
  if (kind === "count") {
    return (
      <svg {...svg}>
        <circle cx="52" cy="88" r="38" fill="#ffe600" />
        <g stroke="#ffe600" strokeWidth="5" strokeLinecap="round">
          <line x1="52" y1="38" x2="46" y2="10" /><line x1="82" y1="54" x2="108" y2="26" />
          <line x1="20" y1="58" x2="4" y2="34" /><line x1="94" y1="82" x2="128" y2="74" />
        </g>
        <circle cx="145" cy="95" r="26" fill="#ff2e4c" /><circle cx="108" cy="120" r="22" fill="#ff2e4c" />
        <path d="M145 69 Q153 56 164 60" stroke="#14532d" strokeWidth="4" fill="none" />
        <text x="116" y="52" fill="#ffffff" fontSize="34" fontWeight="900">1 2 3</text>
      </svg>
    );
  }
  if (kind === "compare") {
    return (
      <svg {...svg}>
        <path d="M110 15 Q160 40 190 120 L200 200 L95 200 Z" fill="#7c00ff" />
        <circle cx="62" cy="74" r="34" fill="#ffe01b" />
        <text x="48" y="88" fill="#1b2559" fontSize="42" fontWeight="900">&gt;</text>
        <circle cx="142" cy="78" r="30" fill="#00e5ff" />
        <text x="129" y="92" fill="#1b2559" fontSize="40" fontWeight="900">&lt;</text>
      </svg>
    );
  }
  if (kind === "add") {
    return (
      <svg {...svg}>
        <rect x="24" y="86" width="38" height="38" rx="6" fill="#ffe01b" />
        <rect x="24" y="42" width="38" height="38" rx="6" fill="#ff85e1" />
        <text x="76" y="102" fill="#ffffff" fontSize="48" fontWeight="900">+</text>
        <rect x="124" y="64" width="44" height="44" rx="6" fill="#00e8a5" />
        <circle cx="164" cy="36" r="14" fill="#ff85e1" />
      </svg>
    );
  }
  if (kind === "sub") {
    return (
      <svg {...svg}>
        <ellipse cx="64" cy="70" rx="28" ry="34" fill="#ffe01b" /><ellipse cx="128" cy="64" rx="26" ry="32" fill="#00e5ff" />
        <rect x="74" y="102" width="52" height="14" rx="7" fill="#ffffff" />
        <line x1="64" y1="104" x2="60" y2="144" stroke="#ffffff" strokeWidth="3" /><line x1="128" y1="96" x2="132" y2="140" stroke="#ffffff" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg {...svg}>
      <polygon points="62,28 106,110 18,110" fill="#ffe01b" />
      <circle cx="144" cy="62" r="32" fill="#ff3d00" />
      <rect x="108" y="88" width="48" height="48" rx="6" fill="#7c00ff" transform="rotate(12 132 112)" />
    </svg>
  );
}

/**
 * Colour tile with the topic illustration (as in the Teacher library); `chip` sits in the bottom-left corner.
 * With `lesson` the lesson's own cat and "Bài N" are shown too, like the lesson cards of the library.
 */
export function ArtTile({ slot, chip, tone, lesson }: { slot: ArtSlot; chip?: string; tone?: string; lesson?: boolean }) {
  const kind = artKind(slot);
  return (
    <span className="ph-art" style={{ background: ART_COLOR[kind] }}>
      <LessonArt kind={kind} />
      {lesson && <><span className="ph-lessonno">Bài {slot.lesson + 1}</span>
        <CatemyMiniCatSvg variant={lessonCat(slot)} className="ph-art-cat" aria-hidden="true" /></>}
      {chip && <span className={`ph-chip ${tone ?? ""}`}>{chip}</span>}
    </span>
  );
}

export function Stars({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="ph-stars" role="img" aria-label={`${count} trên 3 sao`}>
      {[1, 2, 3].map((n) => <Star key={n} size={18} fill={n <= count ? "currentColor" : "none"} aria-hidden="true" />)}
    </span>
  );
}

/** A lesson of the child (started or not yet). Opens the lesson's own page. */
export function LessonCard({ skill, slots }: { skill: ParentSkillProgress; slots: ArtSlots }) {
  const state = learnState(skill);
  const title = lessonName(skill);
  return (
    <Link className={`ph-lcard ${state.key}`} to={`/parent/learning/${encodeURIComponent(skill.skillCode)}`}
      aria-label={`${title}. ${state.label}. ${lessonLine(skill)}`}>
      <ArtTile slot={slots.skillSlot(skill)} lesson chip={state.label} tone={state.key} />
      <span className="ph-lbody">
        <b>{title}</b>
        <Stars count={state.stars} />
        <small>{lessonLine(skill)}</small>
      </span>
    </Link>
  );
}
