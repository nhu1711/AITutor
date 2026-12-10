import { useState } from "react";
import type { AiVisualAid } from "../../../types/aiTutor";
import { speakVietnamese } from "../recognition/vietnameseTts";

const ITEM_EMOJI: Record<string, { icon: string; label: string }> = {
  apple: { icon: "🍎", label: "quả táo" },
  star: { icon: "⭐", label: "ngôi sao" },
  candy: { icon: "🍬", label: "viên kẹo" },
  pencil: { icon: "✏️", label: "bút chì" },
  flower: { icon: "🌸", label: "bông hoa" },
};

function getItemMeta(item?: string | null) {
  return ITEM_EMOJI[(item ?? "apple").toLowerCase()] ?? ITEM_EMOJI.apple;
}

export function AiVisualAidCard({ aid }: { aid: AiVisualAid }) {
  const [tapped, setTapped] = useState<number[]>([]);

  function toggleTap(idx: number) {
    setTapped((prev) => {
      if (prev.includes(idx)) {
        return prev.filter((item) => item !== idx);
      }
      const next = [...prev, idx];
      speakVietnamese(String(next.length));
      return next;
    });
  }

  return (
    <div className="ai-visual-card" aria-label={aid.caption ?? "Hình minh họa ví dụ"}>
      {aid.kind === "COUNTING_OBJECTS" && aid.count && aid.count > 0 ? (
        <div className="ai-visual-objects">
          {Array.from({ length: Math.min(10, aid.count) }, (_, idx) => {
            const order = tapped.indexOf(idx);
            const active = order >= 0;
            const meta = getItemMeta(aid.item);
            return (
              <button
                key={idx}
                type="button"
                className={`ai-visual-obj-btn ${active ? "is-counted" : ""}`}
                onClick={() => toggleTap(idx)}
                aria-label={`${meta.label} thứ ${idx + 1}`}
                aria-pressed={active}
              >
                <span className="ai-visual-emoji" aria-hidden="true">
                  {meta.icon}
                </span>
                <span className="ai-visual-num">{active ? order + 1 : "·"}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {aid.kind === "ADD_SUB_GROUPS" && aid.leftCount && aid.rightCount ? (
        <div className="ai-visual-groups">
          <div className="ai-visual-group">
            {Array.from({ length: Math.min(9, aid.leftCount) }, (_, idx) => (
              <span key={`l-${idx}`} className="ai-visual-emoji" aria-hidden="true">
                {getItemMeta(aid.item).icon}
              </span>
            ))}
          </div>
          <span className="ai-visual-op" aria-hidden="true">
            {aid.operation === "SUB" ? "−" : "+"}
          </span>
          <div
            className={`ai-visual-group ${aid.operation === "SUB" ? "is-subtracted" : ""}`}
          >
            {Array.from({ length: Math.min(9, aid.rightCount) }, (_, idx) => (
              <span key={`r-${idx}`} className="ai-visual-emoji" aria-hidden="true">
                {getItemMeta(aid.item).icon}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {aid.kind === "TENS_UNITS" ? (
        <div className="ai-visual-tens">
          {aid.tens && aid.tens > 0 ? (
            <div className="ai-visual-tens-group">
              {Array.from({ length: Math.min(5, aid.tens) }, (_, idx) => (
                <span key={`ten-${idx}`} className="ai-visual-ten-bundle">
                  Bó 10
                </span>
              ))}
            </div>
          ) : null}
          {aid.ones && aid.ones > 0 ? (
            <div className="ai-visual-ones-group">
              {Array.from({ length: Math.min(9, aid.ones) }, (_, idx) => (
                <span key={`one-${idx}`} className="ai-visual-one-stick">
                  1
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {aid.caption ? <p className="ai-visual-caption">{aid.caption}</p> : null}
    </div>
  );
}
