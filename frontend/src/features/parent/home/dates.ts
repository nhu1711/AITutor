import { localDateInput } from "../../teacher-parent/components";

export type RangePreset = "7" | "30" | "custom";

export const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** Inclusive local-date range for a preset; "custom" keeps what the parent typed. */
export function presetRange(preset: RangePreset, custom: { from: string; to: string }, today = new Date()) {
  if (preset === "custom") return custom;
  const days = preset === "7" ? 7 : 30;
  return { from: localDateInput(addDays(today, -(days - 1))), to: localDateInput(today) };
}

/** Every local date (yyyy-mm-dd) from `from` to `to`, inclusive. */
export function eachDay(from: string, to: string) {
  const out: string[] = [];
  let day = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (day <= end && out.length < 400) {
    out.push(localDateInput(day));
    day = addDays(day, 1);
  }
  return out;
}

export const localDayOf = (iso: string) => localDateInput(new Date(iso));

const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const weekdayShort = (day: string) => WEEKDAY[new Date(`${day}T00:00:00`).getDay()];
export const dayMonth = (day: string) => {
  const [, month, date] = day.split("-");
  return `${date}/${month}`;
};

export const firstName = (fullName: string) => fullName.trim().split(/\s+/).slice(-1)[0] ?? fullName;
export const initial = (fullName: string) => firstName(fullName).charAt(0).toUpperCase() || "?";
