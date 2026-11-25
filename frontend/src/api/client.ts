type ApiRequestOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function api<T>(
  path: string,
  { body, headers, ...options }: ApiRequestOptions = {},
): Promise<T> {
  const base =
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1";
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      "x-mock-student-id": getMockLearningStudentId() ?? "__not-a-student__",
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
  return response.json() as Promise<T>;
}
import { getMockLearningStudentId } from "./mockLearningIdentity";
