export type Profile = {
  id: number;
  username: string;
  email: string;
  role: "STUDENT" | "TEACHER" | "PARENT";
  status: string;
  emailVerified: boolean;
  teacherApprovalStatus: string;
};
const base =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8080/api/v1";
let csrf = "";
async function request<T>(path: string, init: RequestInit = {}) {
  if (!csrf && path != "/auth/csrf") {
    const c = await fetch(`${base}/auth/csrf`, { credentials: "include" });
    csrf = (await c.json()).token;
  }
  const res = await fetch(`${base}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-XSRF-TOKEN": csrf,
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res
      .json()
      .catch(() => ({ message: "Yêu cầu không thành công" }));
    throw new Error(body.message ?? "Yêu cầu không thành công");
  }
  const body = await res.text();
  return body ? (JSON.parse(body) as T) : (undefined as T);
}
export const authApi = {
  register: (x: unknown) =>
    request<void>("/auth/register", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  verify: (x: unknown) =>
    request<void>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  resend: (email: string) =>
    request<void>("/auth/resend-verification-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  login: (x: unknown) =>
    request<Profile>("/auth/login", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<Profile>("/auth/me"),
  forgot: (email: string) =>
    request<void>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  verifyReset: (x: unknown) =>
    request<void>("/auth/verify-reset-otp", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  reset: (x: unknown) =>
    request<void>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  change: (x: unknown) =>
    request<void>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(x),
    }),
  oauthStatus: () =>
    request<{ pendingRegistration: boolean }>("/auth/oauth/status"),
  completeOAuthRegistration: (x: unknown) =>
    request<{ role: "STUDENT" | "TEACHER" | "PARENT" }>(
      "/auth/oauth/complete-registration",
      {
        method: "POST",
        body: JSON.stringify(x),
      },
    ),
};

export function beginGoogleLogin() {
  window.location.assign(
    `${base.replace("/api/v1", "")}/oauth2/authorization/google`,
  );
}
