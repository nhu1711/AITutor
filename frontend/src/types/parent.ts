import type { infer as Infer } from "zod";
import type {
  parentActivitySchema,
  parentAssignmentSchema,
  parentChildSchema,
  parentLinkCodeSchema,
  parentProgressSchema,
  parentReportSchema,
  parentSkillProgressSchema,
  parentMasteryPointSchema,
  parentSkillHistorySchema,
  redeemParentLinkSchema,
} from "../schemas/parent";

export type ParentChild = Infer<typeof parentChildSchema>;
export type ParentSkillProgress = Infer<typeof parentSkillProgressSchema>;
export type ParentActivity = Infer<typeof parentActivitySchema>;
export type ParentAssignment = Infer<typeof parentAssignmentSchema>;
export type ParentProgress = Infer<typeof parentProgressSchema>;
export type ParentReport = Infer<typeof parentReportSchema>;
export type ParentMasteryPoint = Infer<typeof parentMasteryPointSchema>;
export type ParentSkillHistory = Infer<typeof parentSkillHistorySchema>;
export type ParentLinkCode = Infer<typeof parentLinkCodeSchema>;
export type RedeemParentLinkRequest = Infer<typeof redeemParentLinkSchema>;
