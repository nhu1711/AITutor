import { z } from "zod";
import { adminMaterialReferencesSchema, adminMaterialSchema } from "../../../schemas/admin";
import type {
  AdminMaterial,
  AdminMaterialReferences,
  MaterialComponentType,
  MaterialStatus,
  MaterialType,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export type AdminMaterialComponentInput = {
  componentType: MaterialComponentType;
  text?: string;
  storageUrl?: string;
  mimeType?: string;
  altText?: string;
  transcript?: string;
  durationSeconds?: number;
  rightsNote?: string;
};

export type AdminMaterialLessonOrderInput = {
  lessonId: number;
  orderIndex?: number;
};

export const adminMaterialApi = {
  async list(): Promise<AdminMaterial[]> {
    const raw = await adminRequest<unknown>("/admin/materials");
    return z.array(adminMaterialSchema).parse(raw);
  },

  async references(): Promise<AdminMaterialReferences> {
    const raw = await adminRequest<unknown>("/admin/materials/references");
    return adminMaterialReferencesSchema.parse(raw);
  },

  async create(body: {
    code: string;
    title: string;
    materialType: MaterialType;
    description?: string;
    status?: MaterialStatus;
    components?: AdminMaterialComponentInput[];
    lessonIds?: number[];
    lessonOrders?: AdminMaterialLessonOrderInput[];
    skillIds?: number[];
  }): Promise<AdminMaterial> {
    const raw = await adminRequest<unknown>("/admin/materials", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminMaterialSchema.parse(raw);
  },

  async update(
    id: number,
    body: {
      title: string;
      materialType: MaterialType;
      description?: string;
      status: MaterialStatus;
      components?: AdminMaterialComponentInput[];
      lessonIds?: number[];
      lessonOrders?: AdminMaterialLessonOrderInput[];
      skillIds?: number[];
    },
  ): Promise<AdminMaterial> {
    const raw = await adminRequest<unknown>(`/admin/materials/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminMaterialSchema.parse(raw);
  },

  async updateStatus(id: number, status: MaterialStatus): Promise<AdminMaterial> {
    const raw = await adminRequest<unknown>(`/admin/materials/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    return adminMaterialSchema.parse(raw);
  },
};
