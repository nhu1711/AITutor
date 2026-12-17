import { formatMasteryLabel } from "../../learning/domain/mastery";

const TONES: Record<string, string> = {
  MASTERED: "is-mastered",
  NEARLY_MASTERED: "is-nearly",
  DEVELOPING: "is-developing",
  NOT_STARTED: "is-empty",
};

/** Current Mastery level with a Vietnamese label. Never implies a historical level. */
export function MasteryBadge({ level, current = false }: { level: string | null | undefined; current?: boolean }) {
  const tone = (level && TONES[level]) || "is-empty";
  return (
    <span className={`tp-mastery ${tone}`}>
      {formatMasteryLabel(level ?? undefined)}
      {current && <span className="tp-visually-hidden"> (mức hiện tại)</span>}
    </span>
  );
}
