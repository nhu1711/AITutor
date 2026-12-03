import { getMockLearningStudentId } from "./mockLearningIdentity";
import type { LearningSource } from "../features/learning/api/learningSource";

type ApiRequestOptions = Omit<RequestInit, "body"> & { body?: unknown; source?: LearningSource };
export class ApiError extends Error {
  constructor(message: string, public readonly status?: number) { super(message); this.name = "ApiError"; }
}
function messageFor(status: number) {
  if (status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  if (status === 403) return "Bạn không có quyền truy cập nội dung này.";
  if (status === 404) return "Không tìm thấy nội dung học.";
  if (status === 409) return "Phiên học đã thay đổi. Vui lòng tải lại và thử tiếp.";
  if (status === 400 || status === 422) return "Câu trả lời chưa hợp lệ. Hãy kiểm tra và thử lại.";
  return "Không thể tải dữ liệu. Vui lòng thử lại.";
}
export async function api<T>(path: string, { body, headers, source, ...options }: ApiRequestOptions = {}): Promise<T> {
  const base = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1";
  if (source === "mock" && !import.meta.env.DEV) throw new ApiError("Nội dung này chưa khả dụng.");
  // Mock requests use a local-only namespace: if MSW is unavailable they must
  // never accidentally reach the real learning backend.
  const requestBase = source === "mock" ? `${window.location.origin}/__catemy_mock__/api/v1` : base;
  const url = `${requestBase}${path}${source === "real" ? `${path.includes("?") ? "&" : "?"}realLearning=1` : ""}`;
  const signal = options.signal ?? (typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(15000) : undefined);
  let csrf = "";
  try {
    if (source === "real" && options.method && options.method !== "GET") {
      const tokenResponse = await fetch(`${base}/auth/csrf`, { credentials: "include", signal });
      if (!tokenResponse.ok) throw new ApiError(messageFor(tokenResponse.status), tokenResponse.status);
      csrf = (await tokenResponse.json() as { token: string }).token;
    }
    const response = await fetch(url, {
      ...options,
      signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(source === "mock" ? { "x-mock-student-id": getMockLearningStudentId() ?? "__not-a-student__" } : {}),
        ...(csrf ? { "X-XSRF-TOKEN": csrf } : {}),
        ...headers,
      },
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new ApiError([400, 401, 403, 404, 409, 422].includes(response.status) ? messageFor(response.status) : error?.message ?? messageFor(response.status), response.status);
    }
    return response.json() as Promise<T>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError") ? "Yêu cầu đã hết thời gian. Hãy thử lại." : "Không thể kết nối máy chủ. Hãy kiểm tra kết nối và thử lại.");
  }
}
