import type { infer as Infer } from "zod";
import type {
  parentActivitySchema,
  parentAssignmentSchema,
  parentChildSchema,
  parentLinkCodeSchema,
  parentProgressSchema,
  parentReportSchema,
  parentSkillProgressSchema,
  redeemParentLinkSchema,
} from "../schemas/parent";

export type ParentChild = Infer<typeof parentChildSchema>;
export type ParentSkillProgress = Infer<typeof parentSkillProgressSchema>;
export type ParentActivity = Infer<typeof parentActivitySchema>;
export type ParentAssignment = Infer<typeof parentAssignmentSchema>;
export type ParentProgress = Infer<typeof parentProgressSchema>;
export type ParentReport = Infer<typeof parentReportSchema>;
export type ParentLinkCode = Infer<typeof parentLinkCodeSchema>;
export type RedeemParentLinkRequest = Infer<typeof redeemParentLinkSchema>;
