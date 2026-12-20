import { useId } from "react";
import { validateDateRange } from "./dateRange";

type DateRangeFilterProps = {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  maxDays?: number;
  legend?: string;
  /** Overrides the built-in validation message (null hides it). */
  error?: string | null;
};

/** Local calendar dates (YYYY-MM-DD). The caller converts them to API boundaries. */
export function DateRangeFilter({ from, to, onChange, maxDays, legend = "Khoảng thời gian", error: override }: DateRangeFilterProps) {
  const id = useId();
  const error = override === undefined ? validateDateRange(from, to, maxDays) : override;
  return (
    <fieldset className="tp-date-range" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>{legend}</legend>
      <label>
        Từ ngày
        <input type="date" value={from} max={to || undefined}
          onChange={(event) => onChange({ from: event.target.value, to })} />
      </label>
      <label>
        Đến ngày
        <input type="date" value={to} min={from || undefined}
          onChange={(event) => onChange({ from, to: event.target.value })} />
      </label>
      {(from || to) && (
        <button type="button" className="tp-link-btn" onClick={() => onChange({ from: "", to: "" })}>
          Xóa lọc
        </button>
      )}
      {error && <p id={`${id}-error`} role="alert" className="tp-field-error">{error}</p>}
    </fieldset>
  );
}
