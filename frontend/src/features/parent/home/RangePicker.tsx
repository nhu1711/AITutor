import { useParentHome } from "./ParentHomeContext";
import type { RangePreset } from "./dates";

const PRESETS: [RangePreset, string][] = [["7", "7 ngày"], ["30", "30 ngày"], ["custom", "Tùy chọn"]];

/** Time range for every Parent page: two presets, or two dates the parent picks. */
export function RangePicker() {
  const { preset, setPreset, custom, setCustom, rangeError } = useParentHome();
  return (
    <div className="ph-range" role="group" aria-label="Khoảng thời gian">
      {PRESETS.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={preset === value} onClick={() => setPreset(value)}>{label}</button>
      ))}
      {preset === "custom" && (
        <span className="ph-range-custom">
          <input type="date" aria-label="Từ ngày" value={custom.from} max={custom.to || undefined}
            onChange={(event) => setCustom({ ...custom, from: event.target.value })} />
          –
          <input type="date" aria-label="Đến ngày" value={custom.to} min={custom.from || undefined}
            onChange={(event) => setCustom({ ...custom, to: event.target.value })} />
        </span>
      )}
      {rangeError && <span className="ph-range-error" role="alert">{rangeError}</span>}
    </div>
  );
}
