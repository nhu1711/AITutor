export const MAX_RANGE_DAYS = 365;

/** Start of a local calendar day as an ISO instant; addDays=1 gives the exclusive end. */
export function localDateBoundary(value: string, addDays = 0) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}

export function localDateInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Returns a Vietnamese validation message, or null when the range is valid or open. */
export function validateDateRange(from: string, to: string, maxDays = MAX_RANGE_DAYS): string | null {
  if (!from || !to) return null;
  if (from > to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  const days = Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000) + 1;
  if (days > maxDays) return `Khoảng thời gian tối đa ${maxDays} ngày.`;
  return null;
}
