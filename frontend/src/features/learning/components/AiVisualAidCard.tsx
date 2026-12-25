import { useState } from "react";
import type { AiVisualAid } from "../../../types/aiTutor";
import { speakVietnamese } from "../recognition/vietnameseTts";
import { MathObjectArtwork } from "./MathObjectArtwork";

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
        <div className="ai-visual-counting-wrap">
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
                    <MathObjectArtwork symbol={meta.icon} className="math-object-art is-ai-visual" />
                  </span>
                  <span className="ai-visual-num">{active ? order + 1 : "·"}</span>
                </button>
              );
            })}
          </div>
          {tapped.length > 0 ? (
            <button
              type="button"
              className="ai-visual-reset-btn"
              onClick={() => setTapped([])}
            >
              Đếm lại
            </button>
          ) : null}
        </div>
      ) : null}

      {aid.kind === "COMPARE_GROUPS" && aid.leftCount && aid.rightCount ? (
        <div className="ai-visual-compare">
          <button
            type="button"
            className="ai-visual-compare-btn"
            onClick={() =>
              speakVietnamese(`Bên trái có ${aid.leftCount} ${getItemMeta(aid.item).label}`)
            }
            aria-label={`Nhóm bên trái có ${aid.leftCount} ${getItemMeta(aid.item).label}`}
          >
            <div className="ai-visual-compare-icons" aria-hidden="true">
              {Array.from({ length: Math.min(8, aid.leftCount) }, (_, idx) => (
                <span key={`cl-${idx}`} className="ai-visual-emoji">
                  <MathObjectArtwork symbol={getItemMeta(aid.item).icon} className="math-object-art is-ai-compare" />
                </span>
              ))}
            </div>
            <span className="ai-visual-compare-count">{aid.leftCount}</span>
          </button>
          <span className="ai-visual-vs" aria-hidden="true">
            so với
          </span>
          <button
            type="button"
            className="ai-visual-compare-btn"
            onClick={() =>
              speakVietnamese(`Bên phải có ${aid.rightCount} ${getItemMeta(aid.item).label}`)
            }
            aria-label={`Nhóm bên phải có ${aid.rightCount} ${getItemMeta(aid.item).label}`}
          >
            <div className="ai-visual-compare-icons" aria-hidden="true">
              {Array.from({ length: Math.min(8, aid.rightCount) }, (_, idx) => (
                <span key={`cr-${idx}`} className="ai-visual-emoji">
                  <MathObjectArtwork symbol={getItemMeta(aid.item).icon} className="math-object-art is-ai-compare" />
                </span>
              ))}
            </div>
            <span className="ai-visual-compare-count">{aid.rightCount}</span>
          </button>
        </div>
      ) : null}

      {aid.kind === "NUMBER_SEQUENCE_EXAMPLE" && aid.sequence && aid.sequence.length > 0 ? (
        <div className="ai-visual-seq" role="list" aria-label="Dãy số ví dụ">
          {aid.sequence.slice(0, 10).map((val, idx) =>
            val === null ? (
              <span
                key={`seq-${idx}`}
                role="listitem"
                className="ai-visual-seq-tile is-blank"
                aria-label="Ô trống cần tìm"
              >
                ?
              </span>
            ) : (
              <button
                key={`seq-${idx}`}
                type="button"
                role="listitem"
                className="ai-visual-seq-tile"
                onClick={() => speakVietnamese(String(val))}
                aria-label={`Số ${val}`}
              >
                {val}
              </button>
            ),
          )}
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
