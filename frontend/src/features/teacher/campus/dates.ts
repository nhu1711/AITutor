const two = (value: number) => String(value).padStart(2, "0");

/** "19/12" — day and month of an ISO timestamp in local time (the same on every browser locale). */
export function dayMonth(value: string) {
  const date = new Date(value);
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}`;
}

/** "08:05" — hour and minute of an ISO timestamp in local time. */
export function hourMinute(value: string) {
  const date = new Date(value);
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}
