import { api } from "../../../api/client";
import { z } from "zod";
import type { RedeemParentLinkRequest } from "../../../types/parent";
import { parentAssignmentDetailSchema, parentAssignmentSchema, parentChildSchema, parentLinkCodeSchema, parentProgressSchema, parentReportSchema, redeemParentLinkSchema } from "../../../schemas/parent";

const root = "/parent";
async function parsed<T>(path: string, schema: z.ZodType<T>, options?: Parameters<typeof api>[1]): Promise<T> {
  return schema.parse(await api<unknown>(path, options));
}

const query = (from?: string, to?: string) => {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  params.set("timeZone", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  return `?${params.toString()}`;
};

export const parentApi = {
  children: () => parsed(`${root}/children`, z.array(parentChildSchema)),
  link: async (code: RedeemParentLinkRequest["code"]) => {
    const request = redeemParentLinkSchema.safeParse({ code });
    if (!request.success) throw new Error("Mã liên kết không hợp lệ hoặc đã hết hạn.");
    return parsed(`${root}/links`, parentChildSchema, { method: "POST", body: request.data });
  },
  unlink: (studentId: number) => api<void>(`${root}/children/${studentId}`, { method: "DELETE" }),
  issueCode: () => parsed(`${root}/link-code`, parentLinkCodeSchema, { method: "POST" }),
  progress: (studentId: number, from?: string, to?: string) =>
    parsed(`${root}/children/${studentId}/progress${query(from, to)}`, parentProgressSchema),
  report: (studentId: number, from?: string, to?: string) =>
    parsed(`${root}/children/${studentId}/report${query(from, to)}`, parentReportSchema),
  assignments: (studentId: number) =>
    parsed(`${root}/children/${studentId}/assignments`, z.array(parentAssignmentSchema)),
  assignmentDetail: (studentId: number, assignmentId: number) =>
    parsed(`${root}/children/${studentId}/assignments/${assignmentId}`, parentAssignmentDetailSchema),
};
