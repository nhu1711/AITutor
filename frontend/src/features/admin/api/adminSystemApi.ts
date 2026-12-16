import { z } from "zod";
import {
  adminAuditLogItemSchema,
  adminAuditLogPageSchema,
  adminDashboardSummarySchema,
} from "../../../schemas/admin";
import type { AdminAuditLogPage, AdminDashboardSummary } from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export const adminSystemApi = {
  async dashboardSummary(): Promise<AdminDashboardSummary> {
    const raw = await adminRequest<unknown>("/admin/dashboard/summary");
    return adminDashboardSummarySchema.parse(raw);
  },

  async auditLogs(params?: {
    action?: string;
    page?: number;
    size?: number;
  }): Promise<AdminAuditLogPage> {
    const page = params?.page ?? 0;
    const size = params?.size ?? 20;
    const qs = new URLSearchParams();
    if (params?.action?.trim()) qs.set("action", params.action.trim());
    qs.set("page", String(page));
    qs.set("size", String(size));
    const query = qs.toString();
    const raw = await adminRequest<unknown>(`/admin/audit-logs?${query}`);

    // Backward-compatible fallback if backend hasn't been restarted yet and returns a plain array.
    if (Array.isArray(raw)) {
      const all = z.array(adminAuditLogItemSchema).parse(raw);
      const totalCount = all.length;
      const totalPages = totalCount === 0 ? 1 : Math.ceil(totalCount / size);
      const safePage = Math.min(Math.max(0, page), totalPages - 1);
      const items = all.slice(safePage * size, (safePage + 1) * size);
      return { items, totalCount, page: safePage, pageSize: size, totalPages };
    }

    return adminAuditLogPageSchema.parse(raw);
  },
};
