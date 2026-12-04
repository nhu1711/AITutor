import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { useAuth } from "../../../app/auth";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { loginSchema } from "../../../schemas/auth";
import { authApi, beginGoogleLogin } from "../api/authApi";
import { AuthPageLayout } from "../components/AuthPageLayout";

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

  return (
    <AuthPageLayout
      eyebrow="CHÀO BẠN!"
      title="Đăng nhập"
      description="Tiếp tục bài học và theo dõi hành trình tiến bộ của bạn."
      footer={
        <p>
          Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link>
        </p>
      }
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(async (values) => {
          setError("");
          try {
            const user = await authApi.login(values);
            setProfile(user);
            navigate(user.role === "STUDENT" ? "/student"
              : user.role === "PARENT" ? "/parent" : "/teacher");
          } catch (reason) {
            setError(
              reason instanceof Error ? reason.message : "Không thể đăng nhập.",
            );
          }
        })}
      >
        <label className="auth-field" htmlFor="identifier">
          <span>Tên đăng nhập hoặc email</span>
          <Input
            autoComplete="username"
            id="identifier"
            placeholder="Nhập tên đăng nhập hoặc email"
            {...register("identifier")}
          />
        </label>
        <label className="auth-field" htmlFor="login-password">
          <span>Mật khẩu</span>
          <Input
            autoComplete="current-password"
            id="login-password"
            placeholder="Nhập mật khẩu"
            type="password"
            {...register("password")}
          />
        </label>
        {(errors.identifier?.message || errors.password?.message) && (
          <p className="auth-field-error" role="alert">
            {errors.identifier?.message ?? errors.password?.message}
          </p>
        )}
        {error && (
          <p className="auth-alert auth-alert--error" role="alert">
            {error}
          </p>
        )}
        <Link className="auth-inline-link" to="/forgot-password">
          Quên mật khẩu?
        </Link>
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>
        <Button
          className="auth-secondary"
          onClick={beginGoogleLogin}
          type="button"
        >
          Tiếp tục với Google
        </Button>
      </form>
    </AuthPageLayout>
  );
}
