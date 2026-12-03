type AdminLogin = { identifier: string; password: string };
type Totp = { code: string };
const base =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1";
let csrf = "";

export async function adminRequest<T>(path: string, init: RequestInit = {}) {
  if (!csrf) {
    const response = await fetch(`${base}/auth/csrf`, {
      credentials: "include",
    });
    csrf = (await response.json()).token;
  }
  const response = await fetch(`${base}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": csrf,
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = await response
      .json()
      .catch(() => ({ message: "Yêu cầu không thành công" }));
    throw new Error(body.message ?? "Yêu cầu không thành công");
  }
  const body = await response.text();
  return body ? (JSON.parse(body) as T) : (undefined as T);
}

const request = adminRequest;

export const adminAuthApi = {
  login: (value: AdminLogin) =>
    request<{ mfaEnrolled: boolean }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(value),
    }),
  setup: () =>
    request<{ otpauthUri: string }>("/admin/auth/mfa/setup", {
      method: "POST",
    }),
  confirm: (value: Totp) =>
    request<{ recoveryCodes: string[] }>("/admin/auth/mfa/confirm", {
      method: "POST",
      body: JSON.stringify(value),
    }),
  verify: (value: Totp) =>
    request<{ role: "ADMIN" }>("/admin/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify(value),
    }),
  recovery: (value: Totp) =>
    request<{ role: "ADMIN" }>("/admin/auth/mfa/recovery", {
      method: "POST",
      body: JSON.stringify(value),
    }),
  me: () =>
    request<{ id: number; email: string; role: "ADMIN" }>("/admin/auth/me"),
  logout: () => request<void>("/admin/auth/logout", { method: "POST" }),
};
