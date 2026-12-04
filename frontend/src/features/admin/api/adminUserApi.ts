import { z } from "zod";
import {
  adminUserSummarySchema,
  reviewTeacherApprovalSchema,
  updateAdminUserRoleSchema,
  updateAdminUserStatusSchema,
} from "../../../schemas/admin";
import type {
  AdminUserSummary,
  ReviewTeacherApprovalRequest,
  UpdateAdminUserRoleRequest,
  UpdateAdminUserStatusRequest,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export type AdminUserFilters = {
  role?: string;
  status?: string;
  teacherApprovalStatus?: string;
  q?: string;
};

export const adminUserApi = {
  async list(filters: AdminUserFilters = {}): Promise<AdminUserSummary[]> {
    const params = new URLSearchParams();
    if (filters.role) params.set("role", filters.role);
    if (filters.status) params.set("status", filters.status);
    if (filters.teacherApprovalStatus) {
      params.set("teacherApprovalStatus", filters.teacherApprovalStatus);
    }
    if (filters.q?.trim()) params.set("q", filters.q.trim());
    const qs = params.toString();
    const raw = await adminRequest<unknown>(`/admin/users${qs ? `?${qs}` : ""}`);
    return z.array(adminUserSummarySchema).parse(raw);
  },

  async updateStatus(
    userId: number,
    body: UpdateAdminUserStatusRequest,
  ): Promise<AdminUserSummary> {
    const payload = updateAdminUserStatusSchema.parse(body);
    const raw = await adminRequest<unknown>(`/admin/users/${userId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminUserSummarySchema.parse(raw);
  },

  async reviewTeacher(
    userId: number,
    body: ReviewTeacherApprovalRequest,
  ): Promise<AdminUserSummary> {
    const payload = reviewTeacherApprovalSchema.parse(body);
    const raw = await adminRequest<unknown>(`/admin/users/${userId}/teacher-approval`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminUserSummarySchema.parse(raw);
  },

  async updateRole(
    userId: number,
    body: UpdateAdminUserRoleRequest,
  ): Promise<AdminUserSummary> {
    const payload = updateAdminUserRoleSchema.parse(body);
    const raw = await adminRequest<unknown>(`/admin/users/${userId}/role`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return adminUserSummarySchema.parse(raw);
  },
};
