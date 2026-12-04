import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { authApi } from "../api/authApi";
import { AuthPageLayout } from "../components/AuthPageLayout";

export function OAuthCompleteRegistrationPage() {
  const { setProfile, setRole: setAuthRole } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<"STUDENT" | "TEACHER" | "PARENT">("STUDENT");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    authApi
      .oauthStatus()
      .then((status) => {
        if (status.pendingRegistration) setReady(true);
        else navigate("/login", { replace: true });
      })
      .catch(() => navigate("/login", { replace: true }));
  }, [navigate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const result = await authApi.completeOAuthRegistration({
        username,
        role,
      });
      try {
        const profile = await authApi.me();
        setProfile(profile);
      } catch {
        setAuthRole(result.role);
      }
      navigate(result.role === "STUDENT" ? "/student"
        : result.role === "PARENT" ? "/parent" : "/teacher");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể hoàn tất đăng ký.",
      );
    }
  }

  if (!ready)
    return (
      <main className="auth-session-loading">
        Đang kiểm tra đăng ký Google...
      </main>
    );
  return (
    <AuthPageLayout
      eyebrow="ĐĂNG KÝ VỚI GOOGLE"
      title="Hoàn tất tài khoản"
      description="Chọn vai trò và tên đăng nhập. Email Google đã được xác thực."
    >
      <form className="auth-form" onSubmit={submit}>
        <fieldset className="auth-role-picker">
          <legend>Vai trò</legend>
          <label>
            <input
              type="radio"
              checked={role === "STUDENT"}
              onChange={() => setRole("STUDENT")}
            />
            <span>
              <strong>Học sinh</strong>
            </span>
          </label>
          <label>
            <input type="radio" checked={role === "PARENT"}
              onChange={() => setRole("PARENT")} />
            <span><strong>Phụ huynh</strong></span>
          </label>
          <label>
            <input
              type="radio"
              checked={role === "TEACHER"}
              onChange={() => setRole("TEACHER")}
            />
            <span>
              <strong>Giáo viên</strong>
            </span>
          </label>
        </fieldset>
        <label className="auth-field">
          <span>Tên đăng nhập</span>
          <Input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </label>
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Button className="auth-submit">Hoàn tất</Button>
      </form>
    </AuthPageLayout>
  );
}

export function OAuthErrorPage() {
  const [params] = useSearchParams();
  const reason = params.get("reason");
  const message =
    reason === "email-exists"
      ? "Email này đã có tài khoản local. Hãy đăng nhập bằng mật khẩu rồi liên kết Google sau."
      : "Google chưa xác thực email này. Hãy dùng một tài khoản Google đã xác minh.";
  return (
    <AuthPageLayout
      eyebrow="GOOGLE SIGN-IN"
      title="Không thể đăng nhập với Google"
      description={message}
    />
  );
}
