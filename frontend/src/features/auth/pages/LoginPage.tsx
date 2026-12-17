import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { useAuth } from "../../../app/auth";
import { loginSchema } from "../../../schemas/auth";
import { authApi, beginGoogleLogin } from "../api/authApi";
import { LoginScene } from "../login-scene/LoginScene";

// UI-only restyle (Catemy login design). Login, Google sign-in and redirects are unchanged.
export function LoginPage() {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });
  const { setProfile } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const fieldError = errors.identifier?.message ?? errors.password?.message;

  return (
    <LoginScene>
      <form
        className="login"
        aria-labelledby="login-heading"
        noValidate
        onSubmit={handleSubmit(async (values) => {
          setError("");
          try {
            const user = await authApi.login(values);
            setProfile(user);
            navigate(user.role === "STUDENT" ? "/student"
              : user.role === "PARENT" ? "/parent" : "/teacher");
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Không thể đăng nhập.");
          }
        })}
      >
        <h1 className="sr" id="login-heading">Chào bạn! Đăng nhập</h1>
        <p className="lead">Tiếp tục bài học và theo dõi hành trình tiến bộ của bé.</p>
        <div className="field">
          <label htmlFor="username">Tên đăng nhập hoặc email</label>
          <div className="entry">
            <svg viewBox="0 0 32 34" aria-hidden="true">
              <defs>
                <linearGradient id="lavender" x2="0" y2="1">
                  <stop stopColor="#8d8dbc" />
                  <stop offset=".5" stopColor="#acadd3" />
                  <stop offset="1" stopColor="#9393c0" />
                </linearGradient>
              </defs>
              <circle cx="16" cy="10" r="7.7" />
              <path d="M2 29Q2 19 16 19T30 29Q30 32 27 32H5Q2 32 2 29" />
            </svg>
            <input type="text" id="username" placeholder="Nhập tên hoặc email"
              autoComplete="username" spellCheck={false} autoCapitalize="none"
              aria-invalid={Boolean(errors.identifier)} {...register("identifier")} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Mật khẩu</label>
          <div className="entry">
            <svg viewBox="0 0 32 34" aria-hidden="true">
              <path d="M6 14V11a10 10 0 0 1 20 0V14H22V11a6 6 0 0 0-12 0V14Z" />
              <rect x="3" y="12.5" width="26" height="20" rx="4" />
              <path fill="white" d="M14.6 23.5a2.6 2.6 0 1 1 2.8 0v3h-2.8z" />
            </svg>
            <input id="password" type="password" placeholder="●●●●●●●●●●●" autoComplete="current-password"
              aria-invalid={Boolean(errors.password)} {...register("password")} />
            <svg className="hidden-eye" viewBox="0 0 38 34" aria-hidden="true" stroke="currentColor"
              strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 16Q9 7 18 7Q29 6 34 17L30 21M25 25Q13 30 4 16M6 4L31 30M19 13A4 4 0 1 1 15 17" />
            </svg>
          </div>
        </div>
        {fieldError && <p className="login-alert" role="alert">{fieldError}</p>}
        {error && <p className="login-alert" role="alert">{error}</p>}
        <div className="forgot"><Link className="link" to="/forgot-password">Quên mật khẩu?</Link></div>
        <button className="action primary" type="submit" disabled={isSubmitting}>
          <svg viewBox="0 0 56 48" fill="currentColor" aria-hidden="true">
            <ellipse cx="7" cy="20" rx="5.7" ry="7.2" transform="rotate(-29 7 20)" />
            <ellipse cx="19" cy="9" rx="6" ry="7.6" transform="rotate(-18 19 9)" />
            <ellipse cx="36" cy="9" rx="6" ry="7.6" transform="rotate(18 36 9)" />
            <ellipse cx="49" cy="20" rx="5.7" ry="7.2" transform="rotate(29 49 20)" />
            <path d="M12 30Q28 6 44 30C51 42 43 49 34 45Q28 43 22 45C13 49 5 42 12 30" />
          </svg>
          {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
        <button className="action secondary" type="button" onClick={beginGoogleLogin}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.55h6.45a5.5 5.5 0 0 1-2.41 3.62v3h3.88c2.27-2.1 3.57-5.17 3.57-8.9Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01A7.2 7.2 0 0 1 5.2 14.3H1.19v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.2 14.3a7.16 7.16 0 0 1 0-4.6V6.6H1.19a12 12 0 0 0 0 10.8Z" />
            <path fill="#F33F32" d="M12 4.7a6.6 6.6 0 0 1 4.59 1.79l3.43-3.44A11.6 11.6 0 0 0 12 0 12 12 0 0 0 1.19 6.6l4.01 3.1A7.14 7.14 0 0 1 12 4.7Z" />
          </svg>
          Tiếp tục với Google
        </button>
        <p className="join">Chưa có tài khoản? <Link className="link" to="/register">Tạo tài khoản</Link></p>
      </form>
    </LoginScene>
  );
}
