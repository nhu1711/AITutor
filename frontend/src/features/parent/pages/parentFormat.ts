const SERVER_MESSAGES: Record<string, string> = {
  "Parent account unavailable":
    "Phiên đăng nhập hiện tại không phải tài khoản phụ huynh. Có thể bạn vừa đăng nhập tài khoản khác ở một tab khác. Hãy đăng xuất rồi đăng nhập lại bằng tài khoản phụ huynh.",
  "Linked child unavailable": "Không tìm thấy học sinh đã liên kết hoặc liên kết đã bị hủy.",
};

export const errorMessage = (error: unknown) => {
  if (!(error instanceof Error)) return "Không thể tải dữ liệu.";
  return SERVER_MESSAGES[error.message] ?? error.message;
};

export const dateTimeLabel = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "Chưa có";

export const dateLabel = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("vi-VN") : "Chưa có";

export const durationLabel = (milliseconds: number) => {
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.floor(milliseconds / 1000) % 60;
  return minutes ? `${minutes} phút${seconds ? ` ${seconds} giây` : ""}` : `${seconds} giây`;
};

const KIND: Record<string, string> = { PRACTICE: "Luyện tập", ASSESSMENT: "Bài đánh giá" };
const STATUS: Record<string, string> = {
  ASSIGNED: "Chưa bắt đầu",
  IN_PROGRESS: "Đang làm",
  COMPLETED: "Đã hoàn thành",
};
export const kindLabel = (kind: string) => KIND[kind] ?? kind;
export const statusLabel = (status: string) => STATUS[status] ?? status;

/** Parent copy uses friendly titles; technical curriculum codes stay in the data only. */
export const parentTitle = (title: string) => title
  .replace(/^\s*\[DEMO-KHA-TP26\]\s*/i, "")
  .replace(/\s+(sắp tới hạn|quá hạn)$/i, "")
  .replace(/\s*\((?:NUM|OPS)-?\d+\)/gi, "")
  .replace(/\b(?:NUM|OPS)-?\d+\s*[:–—-]?\s*/gi, "")
  .trim();

/** Grade assignment may be empty even when a child is enrolled in a classroom. */
export const parentGradeName = (gradeName: string) => gradeName === "Chưa gán khối"
  ? "Chưa cập nhật khối lớp"
  : gradeName;

export const isOverdue = (dueAt: string | null, status: string) =>
  Boolean(dueAt) && status !== "COMPLETED" && new Date(dueAt as string).getTime() < Date.now();

/** Same rule as the Parent API: at most 365 days, start not after end, default last 30 days. */
export const invalidDateRange = (from: string, to: string) => {
  if (!from && !to) return false;
  const todayUtc = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const end = to ? new Date(`${to}T00:00:00Z`) : todayUtc;
  const start = from ? new Date(`${from}T00:00:00Z`) : new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  return start > end || start < new Date(end.getTime() - 365 * 24 * 60 * 60 * 1000);
};
export const DATE_RANGE_ERROR =
  "Khoảng thời gian phải nằm trong 365 ngày và ngày bắt đầu không sau ngày kết thúc.";
