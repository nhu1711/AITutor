import { z } from "zod";
import {
  adminAiTutorConfigCurrentSchema,
  adminAiTutorConfigVersionSchema,
  adminAiTutorMetricsSchema,
  adminAiTutorTokenUsageSchema,
} from "../../../schemas/admin";
import type {
  AdminAiTutorConfigCurrent,
  AdminAiTutorConfigVersion,
  AdminAiTutorMetrics,
  AdminAiTutorTokenUsage,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export const adminAiTutorConfigApi = {
  async current(): Promise<AdminAiTutorConfigCurrent> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config/current");
    return adminAiTutorConfigCurrentSchema.parse(raw);
  },

  async history(): Promise<AdminAiTutorConfigVersion[]> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config/history");
    return z.array(adminAiTutorConfigVersionSchema).parse(raw);
  },

  async metrics(): Promise<AdminAiTutorMetrics> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config/metrics");
    return adminAiTutorMetricsSchema.parse(raw);
  },

  async tokenUsage(sort: "desc" | "asc" = "desc", limit = 50): Promise<AdminAiTutorTokenUsage> {
    const raw = await adminRequest<unknown>(
      `/admin/ai-tutor-config/token-usage?sort=${sort}&limit=${limit}`,
    );
    return adminAiTutorTokenUsageSchema.parse(raw);
  },

  async update(body: {
    expectedVersion: number;
    enabled: boolean;
    allowedGradeIds: number[];
    allowedTopicIds: number[];
    allowedSkillCodes: string[];
    maxSupportLevel: number;
    allowedStrategies: string[];
    maxTurnsPerAttempt: number;
    maxStudentMessageChars: number;
    timeoutMs: number;
    allowApprovedHintFallback: boolean;
    changeSummary?: string;
  }): Promise<AdminAiTutorConfigVersion> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config", {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminAiTutorConfigVersionSchema.parse(raw);
  },

  async restoreDefaults(body: {
    expectedVersion: number;
    reason?: string;
  }): Promise<AdminAiTutorConfigVersion> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config/restore-defaults", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminAiTutorConfigVersionSchema.parse(raw);
  },

  async emergencyDisable(body: {
    expectedVersion: number;
    reason?: string;
  }): Promise<AdminAiTutorConfigVersion> {
    const raw = await adminRequest<unknown>("/admin/ai-tutor-config/emergency-disable", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminAiTutorConfigVersionSchema.parse(raw);
  },
};
