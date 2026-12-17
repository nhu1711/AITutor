import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, type ReactNode } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { useAuth } from "../../../app/auth";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import {
  changePasswordSchema,
  emailSchema,
  otpSchema,
  passwordRequirement,
  registerSchema,
  resetPasswordSchema,
} from "../../../schemas/auth";
import { authApi, beginGoogleLogin } from "../api/authApi";
import { AuthPageLayout } from "../components/AuthPageLayout";

type Values = Record<string, string>;
type Field = {
  autoComplete?: string;
  label: string;
  name: string;
  placeholder: string;
  type?: string;
};

function messageFrom(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Có lỗi xảy ra. Vui lòng thử lại.";
}

function Notice({ error, success }: { error: string; success: string }) {
  return (
    <>
      {success && (
        <p className="auth-alert auth-alert--success" role="status">
          {success}
        </p>
      )}
      {error && (
        <p className="auth-alert auth-alert--error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function FieldErrors({
  errors,
}: {
  errors: Record<string, { message?: string } | undefined>;
}) {
  return (
    <>
      {Object.entries(errors).map(([name, error]) =>
        error?.message ? (
          <p key={name} className="auth-field-error" role="alert">
            {error.message}
          </p>
        ) : null,
      )}
    </>
  );
}

function AuthForm({
  action,
  defaultValues,
  description,
  fields,
  footer,
  onSuccess,
  schema,
  successMessage = "Thao tác thành công.",
  title,
}: {
  action: (values: Values) => Promise<void>;
  defaultValues?: Values;
  description: string;
  fields: Field[];
  footer?: ReactNode;
  onSuccess?: (values: Values) => void;
  schema: z.ZodType;
  successMessage?: string;
  title: string;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues,
    resolver: zodResolver(schema) as Resolver<Values>,
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  return (
    <AuthPageLayout
      eyebrow="TÀI KHOẢN AI TUTOR"
      title={title}
      description={description}
      footer={footer}
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(async (values) => {
          setError("");
          setSuccess("");
          try {
            await action(values);
            setSuccess(successMessage);
            onSuccess?.(values);
          } catch (reason) {
            setError(messageFrom(reason));
          }
        })}
      >
        {fields.map((field) => (
          <label className="auth-field" htmlFor={field.name} key={field.name}>
            <span>{field.label}</span>
            <Input
              autoComplete={field.autoComplete}
              id={field.name}
              placeholder={field.placeholder}
              type={field.type ?? "text"}
              {...register(field.name)}
            />
          </label>
        ))}
        <FieldErrors errors={errors} />
        <Notice error={error} success={success} />
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Đang xử lý..." : "Tiếp tục"}
        </Button>
      </form>
    </AuthPageLayout>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    defaultValues: { role: "STUDENT" },
    resolver: zodResolver(registerSchema),
  });
  const passwordField = register("password");
  const [error, setError] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);

  return (
    <AuthPageLayout
      eyebrow="BẮT ĐẦU HỌC TẬP"
      title="Tạo tài khoản"
      description="Chọn vai trò và tạo tài khoản để bắt đầu hành trình học tập của bạn."
      footer={
        <p>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      }
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(async (values) => {
          setError("");
          try {
            await authApi.register(values);
            navigate(`/verify-email?email=${encodeURIComponent(values.email)}`);
          } catch (reason) {
            setError(messageFrom(reason));
          }
        })}
      >
        <fieldset className="auth-role-picker">
          <legend>Bạn tham gia với vai trò</legend>
          <label>
            <input type="radio" value="STUDENT" {...register("role")} />
            <span>
              <strong>Học sinh</strong>
              <small>Học bài và theo dõi tiến độ.</small>
            </span>
          </label>
          <label>
            <input type="radio" value="TEACHER" {...register("role")} />
            <span>
              <strong>Giáo viên</strong>
              <small>Đồng hành cùng học sinh.</small>
            </span>
          </label>
          <label>
            <input type="radio" value="PARENT" {...register("role")} />
            <span>
              <strong>Phụ huynh</strong>
              <small>Theo dõi tiến độ của con sau khi được liên kết.</small>
            </span>
          </label>
        </fieldset>

        <label className="auth-field" htmlFor="username">
          <span>Tên đăng nhập</span>
          <Input
            autoComplete="username"
            id="username"
            placeholder="Ví dụ: minh_anh01"
            {...register("username")}
          />
        </label>
        <p className="auth-hint">Viết liền, không dấu, không khoảng trắng; có thể dùng chữ, số và dấu _ . -</p>
        <label className="auth-field" htmlFor="email">
          <span>Email</span>
          <Input
            autoComplete="email"
            id="email"
            placeholder="ban@example.com"
            {...register("email")}
          />
        </label>
        <label className="auth-field" htmlFor="password">
          <span>Mật khẩu</span>
          <Input
            {...passwordField}
            autoComplete="new-password"
            id="password"
            placeholder="Tạo mật khẩu"
            type="password"
            aria-describedby="register-password-requirements"
            onBlur={(event) => {
              passwordField.onBlur(event);
              setPasswordFocused(false);
            }}
            onFocus={() => setPasswordFocused(true)}
          />
        </label>
        {passwordFocused && (
          <p className="auth-password-hint" id="register-password-requirements">
            {passwordRequirement}
          </p>
        )}
        <label className="auth-field" htmlFor="confirmPassword">
          <span>Xác nhận mật khẩu</span>
          <Input
            autoComplete="new-password"
            id="confirmPassword"
            placeholder="Nhập lại mật khẩu"
            type="password"
            {...register("confirmPassword")}
          />
        </label>
        <FieldErrors errors={errors} />
        <Notice error={error} success="" />
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
        </Button>
        <Button
          className="auth-secondary"
          onClick={beginGoogleLogin}
          type="button"
        >
          Đăng ký với Google
        </Button>
      </form>
    </AuthPageLayout>
  );
}

export function VerifyEmailPage() {
  const initialEmail =
    new URLSearchParams(window.location.search).get("email") ?? "";
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof otpSchema>>({
    defaultValues: { code: "", email: initialEmail },
    resolver: zodResolver(otpSchema),
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [secondsUntilResend, setSecondsUntilResend] = useState(0);

  useEffect(() => {
    if (secondsUntilResend === 0) return undefined;
    const timer = window.setInterval(() => {
      setSecondsUntilResend((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsUntilResend]);

  return (
    <AuthPageLayout
      eyebrow="BƯỚC CUỐI CÙNG"
      title="Xác thực email"
      description="Nhập mã gồm sáu chữ số được gửi đến email của bạn để kích hoạt tài khoản."
      footer={
        <p>
          Đã xác thực? <Link to="/login">Đăng nhập</Link>
        </p>
      }
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit(async (values) => {
          setError("");
          try {
            await authApi.verify(values);
            setSuccess("Email đã được xác thực. Bạn có thể đăng nhập ngay.");
          } catch (reason) {
            setError(messageFrom(reason));
          }
        })}
      >
        <label className="auth-field" htmlFor="verify-email">
          <span>Email</span>
          <Input
            autoComplete="email"
            id="verify-email"
            placeholder="ban@example.com"
            {...register("email")}
          />
        </label>
        <label className="auth-field" htmlFor="verification-code">
          <span>Mã xác thực</span>
          <Input
            autoComplete="one-time-code"
            id="verification-code"
            inputMode="numeric"
            placeholder="Nhập 6 chữ số"
            {...register("code")}
          />
        </label>
        <FieldErrors errors={errors} />
        <Notice error={error} success={success} />
        <Button className="auth-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Đang xác thực..." : "Xác thực email"}
        </Button>
        <Button
          className="auth-secondary"
          disabled={secondsUntilResend > 0}
          onClick={async () => {
            setError("");
            setSuccess("");
            const parsed = emailSchema.safeParse({ email: getValues("email") });
            if (!parsed.success) {
              setError(parsed.error.issues[0]?.message ?? "Nhập email hợp lệ.");
              return;
            }
            try {
              await authApi.resend(parsed.data.email);
              setSuccess("Đã gửi lại mã. Hãy kiểm tra hộp thư của bạn.");
              setSecondsUntilResend(60);
            } catch (reason) {
              setError(messageFrom(reason));
            }
          }}
          type="button"
        >
          {secondsUntilResend > 0
            ? `Gửi lại sau ${secondsUntilResend}s`
            : "Gửi lại mã"}
        </Button>
      </form>
    </AuthPageLayout>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  return (
    <AuthForm
      action={(values) => authApi.forgot(values.email)}
      description="Nhập email đã đăng ký. Chúng tôi sẽ gửi mã xác thực để bạn tạo mật khẩu mới."
      fields={[
        {
          autoComplete: "email",
          label: "Email",
          name: "email",
          placeholder: "ban@example.com",
        },
      ]}
      footer={<Link to="/login">Quay lại đăng nhập</Link>}
      onSuccess={(values) =>
        navigate(`/verify-reset-otp?email=${encodeURIComponent(values.email)}`)
      }
      schema={emailSchema}
      successMessage="Nếu email hợp lệ, mã xác thực đã được gửi."
      title="Quên mật khẩu?"
    />
  );
}

export function VerifyResetOtpPage() {
  const navigate = useNavigate();
  const initialEmail =
    new URLSearchParams(window.location.search).get("email") ?? "";
  return (
    <AuthForm
      action={async (values) => authApi.verifyReset(values)}
      defaultValues={{ email: initialEmail }}
      description="Nhập mã sáu chữ số vừa được gửi tới email của bạn."
      fields={[
        {
          autoComplete: "email",
          label: "Email",
          name: "email",
          placeholder: "ban@example.com",
        },
        {
          autoComplete: "one-time-code",
          label: "Mã xác thực",
          name: "code",
          placeholder: "Nhập 6 chữ số",
        },
      ]}
      onSuccess={() => navigate("/reset-password")}
      schema={otpSchema}
      title="Xác thực đặt lại mật khẩu"
    />
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  return (
    <AuthForm
      action={(values) => authApi.reset(values)}
      description="Tạo một mật khẩu mới, khó đoán và chỉ dùng cho tài khoản AI Tutor."
      fields={[
        {
          autoComplete: "new-password",
          label: "Mật khẩu mới",
          name: "password",
          placeholder: "Tạo mật khẩu mới",
          type: "password",
        },
        {
          autoComplete: "new-password",
          label: "Xác nhận mật khẩu mới",
          name: "confirmPassword",
          placeholder: "Nhập lại mật khẩu",
          type: "password",
        },
      ]}
      onSuccess={() => navigate("/login")}
      schema={resetPasswordSchema}
      title="Đặt lại mật khẩu"
    />
  );
}

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { setRole } = useAuth();
  return (
    <AuthForm
      action={authApi.change}
      description="Sau khi thay đổi mật khẩu, bạn sẽ cần đăng nhập lại để bảo vệ tài khoản."
      fields={[
        {
          autoComplete: "current-password",
          label: "Mật khẩu hiện tại",
          name: "currentPassword",
          placeholder: "Nhập mật khẩu hiện tại",
          type: "password",
        },
        {
          autoComplete: "new-password",
          label: "Mật khẩu mới",
          name: "newPassword",
          placeholder: "Tạo mật khẩu mới",
          type: "password",
        },
        {
          autoComplete: "new-password",
          label: "Xác nhận mật khẩu mới",
          name: "confirmPassword",
          placeholder: "Nhập lại mật khẩu mới",
          type: "password",
        },
      ]}
      onSuccess={() => {
        setRole(null);
        navigate("/login");
      }}
      schema={changePasswordSchema}
      title="Đổi mật khẩu"
      footer={
        <p>
          <button type="button" className="auth-back-link" onClick={() => navigate(-1)}>
            Quay lại trang trước
          </button>
        </p>
      }
    />
  );
}
