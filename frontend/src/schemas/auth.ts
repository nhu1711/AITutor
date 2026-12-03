import { z } from "zod";

export const passwordRequirement =
  "Mật khẩu tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và chữ số.";

const strongPassword = z
  .string()
  .min(10, passwordRequirement)
  .regex(/[a-z]/, passwordRequirement)
  .regex(/[A-Z]/, passwordRequirement)
  .regex(/\d/, passwordRequirement);

export const loginSchema = z.object({
  identifier: z.string().min(1, "Nhập tên đăng nhập hoặc email."),
  password: z.string().min(1, "Nhập mật khẩu."),
});

export const registerSchema = z
  .object({
    role: z.enum(["STUDENT", "TEACHER", "PARENT"]),
    username: z
      .string()
      .regex(/^[A-Za-z0-9_.-]{3,80}$/, "Tên đăng nhập không hợp lệ."),
    email: z.string().email("Email không hợp lệ."),
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export const emailSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
});

export const otpSchema = emailSchema.extend({
  code: z.string().regex(/^\d{6}$/, "Mã xác thực phải gồm 6 chữ số."),
});

export const resetPasswordSchema = z
  .object({
    password: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại."),
    newPassword: strongPassword,
    confirmPassword: z.string(),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp.",
    path: ["confirmPassword"],
  });
