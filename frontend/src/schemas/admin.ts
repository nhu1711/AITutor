import { z } from "zod";

const nullableText = z.string().nullable();
const positiveId = z.number().int().positive();

export const adminRoleSchema = z.enum(["STUDENT", "TEACHER", "PARENT", "ADMIN"]);
export const adminUserStatusSchema = z.enum(["ACTIVE", "INACTIVE", "LOCKED"]);
export const teacherApprovalStatusSchema = z.enum([
  "NOT_APPLICABLE",
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const adminUserSummarySchema = z.object({
  id: positiveId,
  username: z.string(),
  email: nullableText,
  fullName: nullableText,
  role: adminRoleSchema,
  status: adminUserStatusSchema,
  gradeId: positiveId.nullable(),
  gradeName: nullableText,
  emailVerified: z.boolean(),
  teacherApprovalStatus: teacherApprovalStatusSchema,
  teacherReviewedAt: nullableText,
  teacherReviewedBy: nullableText,
  createdAt: nullableText,
});

export const updateAdminUserStatusSchema = z.object({
  status: adminUserStatusSchema,
});

export const updateAdminUserRoleSchema = z.object({
  role: adminRoleSchema,
});

export const reviewTeacherApprovalSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export const mappedSkillSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  topicName: nullableText,
});

export const adminErrorTypeSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  description: nullableText,
  evidenceCount: z.number().int().nonnegative(),
  skills: z.array(mappedSkillSchema),
});

export const adminSkillOptionSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  topicName: nullableText,
  reviewStatus: z.string(),
});

export const createAdminErrorTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã lỗi cần ít nhất 2 ký tự.")
    .max(40, "Mã lỗi tối đa 40 ký tự.")
    .regex(/^[A-Za-z0-9_]+$/, "Mã lỗi chỉ gồm chữ, số và dấu gạch dưới."),
  name: z.string().trim().min(1, "Vui lòng nhập tên loại lỗi.").max(200),
  description: z.string().trim().max(1000).optional(),
  skillIds: z.array(positiveId).optional(),
});

export const updateAdminErrorTypeSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên loại lỗi.").max(200),
  description: z.string().trim().max(1000).optional(),
});

export const updateErrorTypeSkillsSchema = z.object({
  skillIds: z.array(positiveId),
});
