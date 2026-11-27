const spokenNumbers = [
  "không",
  "một",
  "hai",
  "ba",
  "bốn",
  "năm",
  "sáu",
  "bảy",
  "tám",
  "chín",
  "mười",
  "mười một", "mười hai", "mười ba", "mười bốn", "mười lăm",
  "mười sáu", "mười bảy", "mười tám", "mười chín", "hai mươi",
] as const;

/** Accept a single explicitly supported number, never a substring of a sentence. */
export function parseVietnameseNumber(transcript: string): number | null {
  const normalized = transcript
    .normalize("NFC")
    .toLocaleLowerCase("vi-VN")
    .trim()
    .replace(/^[\s.,!?;:]+|[\s.,!?;:]+$/gu, "")
    .replace(/\s+/gu, " ");
  const spoken = spokenNumbers.indexOf(
    normalized as (typeof spokenNumbers)[number],
  );
  if (spoken !== -1) return spoken;
  if (normalized === "mười năm") return 15;
  if (/^(?:[0-9]|1[0-9]|20)$/u.test(normalized)) return Number(normalized);
  return null;
}
