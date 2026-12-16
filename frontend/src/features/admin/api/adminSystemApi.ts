import { z } from "zod";
import {
  adminAuditLogItemSchema,
  adminDashboardSummarySchema,
} from "../../../schemas/admin";
import type { AdminAuditLogItem, AdminDashboardSummary } from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export const adminSystemApi = {
  async dashboardSummary(): Promise<AdminDashboardSummary> {
    const raw = await adminRequest<unknown>("/admin/dashboard/summary");
    return adminDashboardSummarySchema.parse(raw);
  },

  async auditLogs(params?: { action?: string; limit?: number }): Promise<AdminAuditLogItem[]> {
    const qs = new URLSearchParams();
    if (params?.action?.trim()) qs.set("action", params.action.trim());
    if (params?.limit) qs.set("limit", String(params.limit));
    const query = qs.toString();
    const raw = await adminRequest<unknown>(`/admin/audit-logs${query ? `?${query}` : ""}`);
    return z.array(adminAuditLogItemSchema).parse(raw);
  },
};
