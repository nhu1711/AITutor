import type { infer as Infer } from "zod";
import type {
  adminErrorTypeSchema,
  adminRoleSchema,
  adminSkillOptionSchema,
  adminUserStatusSchema,
  adminUserSummarySchema,
  createAdminErrorTypeSchema,
  mappedSkillSchema,
  reviewTeacherApprovalSchema,
  teacherApprovalStatusSchema,
  updateAdminErrorTypeSchema,
  updateAdminUserRoleSchema,
  updateAdminUserStatusSchema,
  updateErrorTypeSkillsSchema,
} from "../schemas/admin";

export type AdminRole = Infer<typeof adminRoleSchema>;
export type AdminUserStatus = Infer<typeof adminUserStatusSchema>;
export type TeacherApprovalStatus = Infer<typeof teacherApprovalStatusSchema>;
export type AdminUserSummary = Infer<typeof adminUserSummarySchema>;
export type UpdateAdminUserStatusRequest = Infer<typeof updateAdminUserStatusSchema>;
export type UpdateAdminUserRoleRequest = Infer<typeof updateAdminUserRoleSchema>;
export type ReviewTeacherApprovalRequest = Infer<typeof reviewTeacherApprovalSchema>;

export type MappedSkill = Infer<typeof mappedSkillSchema>;
export type AdminErrorType = Infer<typeof adminErrorTypeSchema>;
export type AdminSkillOption = Infer<typeof adminSkillOptionSchema>;
export type CreateAdminErrorTypeRequest = Infer<typeof createAdminErrorTypeSchema>;
export type UpdateAdminErrorTypeRequest = Infer<typeof updateAdminErrorTypeSchema>;
export type UpdateErrorTypeSkillsRequest = Infer<typeof updateErrorTypeSkillsSchema>;
