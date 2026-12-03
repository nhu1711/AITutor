import { z } from "zod";
import { adminRequest } from "./adminAuthApi";

const assessmentSet = z.object({
  id: z.number(), assessment_id: z.number(), skill_code: z.string(),
  skill_name: z.string(), assessment_title: z.string(), set_code: z.string(),
  version_number: z.number(), status: z.string(), question_count: z.number(), selected: z.boolean(),
});
const question = z.object({
  exercise_version_id: z.number(), code: z.string(), title: z.string(),
  displayed_number: z.string().nullable(),
});
export type AdminAssessmentSet = z.infer<typeof assessmentSet>;
export const adminAssessmentApi = {
  list: async () => z.array(assessmentSet).parse(await adminRequest<unknown>("/admin/assessment-sets")),
  questions: async (id: number) => z.array(question).parse(await adminRequest<unknown>(`/admin/assessment-sets/${id}/questions`)),
  clone: async (id: number) => z.object({ id: z.number() }).parse(await adminRequest<unknown>(`/admin/assessment-sets/${id}/clone`, { method: "POST" })),
  reorder: (id: number, versionIds: number[]) => adminRequest<void>(`/admin/assessment-sets/${id}/questions`, { method: "PUT", body: JSON.stringify({ versionIds }) }),
  publish: (id: number) => adminRequest<void>(`/admin/assessment-sets/${id}/publish`, { method: "POST" }),
  select: (id: number) => adminRequest<void>(`/admin/assessment-sets/${id}/select`, { method: "POST" }),
};
