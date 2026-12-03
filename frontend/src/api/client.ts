type ApiRequestOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function api<T>(
  path: string,
  { body, headers, ...options }: ApiRequestOptions = {},
): Promise<T> {
  const base =
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1";
  const realLearning = import.meta.env.VITE_API_MODE === "real" &&
    (path.startsWith("/teacher/") || path.startsWith("/parent/") || path.startsWith("/learning/assignments") ||
    ((path.startsWith("/curriculum/") && !path.includes("mockCatalog=1") &&
      (!path.startsWith("/curriculum/lessons/") || path.includes("lesson-num-count"))) ||
      /lesson-num-count|exercise-n01|assessment-num-01|skill-num-01|\/(?:runs\/attempt|assessment-attempts\/attempt|assessment-sessions\/session)-\d+(?:\/|\?|$)/.test(path)));
  const url = `${base}${path}${realLearning ? `${path.includes("?") ? "&" : "?"}realLearning=1` : ""}`;
  let csrf = "";
  if (realLearning && options.method && options.method !== "GET") {
    const tokenResponse = await fetch(`${base}/auth/csrf`, { credentials: "include" });
    if (!tokenResponse.ok) throw new Error("Không thể xác thực yêu cầu.");
    csrf = (await tokenResponse.json() as { token: string }).token;
  }
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(!realLearning ? { "x-mock-student-id": getMockLearningStudentId() ?? "__not-a-student__" } : {}),
      ...(csrf ? { "X-XSRF-TOKEN": csrf } : {}),
      ...headers,
    },
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(
      error?.message ?? "Không thể tải dữ liệu. Vui lòng thử lại.",
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
import { getMockLearningStudentId } from "./mockLearningIdentity";
