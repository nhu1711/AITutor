import { z } from "zod";
import {
  adminErrorTypeSchema,
  adminSkillOptionSchema,
  createAdminErrorTypeSchema,
  updateAdminErrorTypeSchema,
  updateErrorTypeSkillsSchema,
} from "../../../schemas/admin";
import type {
  AdminErrorType,
  AdminSkillOption,
  CreateAdminErrorTypeRequest,
  UpdateAdminErrorTypeRequest,
  UpdateErrorTypeSkillsRequest,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export const adminErrorApi = {
  async list(): Promise<AdminErrorType[]> {
    const raw = await adminRequest<unknown>("/admin/error-types");
    return z.array(adminErrorTypeSchema).parse(raw);
  },

  async skills(): Promise<AdminSkillOption[]> {
    const raw = await adminRequest<unknown>("/admin/error-types/skills");
    return z.array(adminSkillOptionSchema).parse(raw);
  },

  async create(body: CreateAdminErrorTypeRequest): Promise<AdminErrorType> {
    const payload = createAdminErrorTypeSchema.parse(body);
    const raw = await adminRequest<unknown>("/admin/error-types", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return adminErrorTypeSchema.parse(raw);
  },

  async update(id: number, body: UpdateAdminErrorTypeRequest): Promise<AdminErrorType> {
    const payload = updateAdminErrorTypeSchema.parse(body);
    const raw = await adminRequest<unknown>(`/admin/error-types/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return adminErrorTypeSchema.parse(raw);
  },

  async remove(id: number): Promise<void> {
    await adminRequest<void>(`/admin/error-types/${id}`, { method: "DELETE" });
  },

  async replaceSkills(
    id: number,
    body: UpdateErrorTypeSkillsRequest,
  ): Promise<AdminErrorType> {
    const payload = updateErrorTypeSkillsSchema.parse(body);
    const raw = await adminRequest<unknown>(`/admin/error-types/${id}/skills`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return adminErrorTypeSchema.parse(raw);
  },
};
