import { z } from "zod";

const positiveId = z.number().int().positive();
const nullableText = z.string().nullable();
const nullableCount = z.number().int().nonnegative().nullable();

export const parentChildSchema = z.object({
  studentId: positiveId,
  fullName: z.string(),
  gradeName: z.string(),
  linkedAt: z.string(),
});
export const parentLinkCodeSchema = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.string(),
});
export const parentSkillProgressSchema = z.object({
  skillCode: z.string(),
  skillName: z.string(),
  masteryLevel: z.string(),
  masteryScore: z.number(),
  practiceAttempts: z.number().int().nonnegative(),
  practiceCorrect: z.number().int().nonnegative(),
  hintUses: z.number().int().nonnegative(),
  completedAssessments: z.number().int().nonnegative(),
  latestAssessmentCorrect: nullableCount,
  latestAssessmentTotal: nullableCount,
  latestAssessmentAt: nullableText,
  aiSupportUses: z.number().int().nonnegative().default(0),
  // The topic and lesson the child sees in the Student area; null when the skill is not in a published lesson.
  topicName: z.string().nullable().default(null),
  topicOrder: z.number().int().nullable().default(null),
  lessonTitle: z.string().nullable().default(null),
  lessonOrder: z.number().int().nullable().default(null),
});
export const parentActivitySchema = z.object({
  kind: z.enum(["PRACTICE", "ASSESSMENT"]),
  activityId: positiveId,
  title: z.string(),
  skillCodes: z.string(),
  correct: z.boolean().nullable(),
  correctCount: nullableCount,
  totalCount: nullableCount,
  hintCount: z.number().int().nonnegative(),
  occurredAt: z.string(),
  elapsedMs: z.number().int().nonnegative().nullable(),
  aiSupportCount: z.number().int().nonnegative().default(0),
});
export const parentAssignmentSchema = z.object({
  assignmentId: positiveId,
  title: z.string(),
  kind: z.string(),
  status: z.string(),
  assignedAt: z.string(),
  availableFrom: nullableText,
  dueAt: nullableText,
  contentCount: z.number().int().nonnegative(),
  /** Practice the teacher made from the Support suggestions: listed apart from plain practice. */
  review: z.boolean().default(false),
  // The topic and lesson the work belongs to (the same ones the child sees); null when unknown.
  topicName: nullableText.default(null),
  topicOrder: z.number().int().nullable().default(null),
  lessonTitle: nullableText.default(null),
});
export const parentAssignmentDetailSchema = z.object({
  assignmentId: positiveId,
  title: z.string(),
  kind: z.string(),
  status: z.string(),
  assignedAt: z.string(),
  availableFrom: nullableText,
  dueAt: nullableText,
  completedAt: nullableText,
  contentTitles: z.array(z.string()),
  practiceAttempts: z.number().int().nonnegative(),
  practiceCorrect: z.number().int().nonnegative(),
  assessmentCorrect: nullableCount,
  assessmentTotal: nullableCount,
  review: z.boolean().default(false),
  topicName: nullableText.default(null),
  lessonTitle: nullableText.default(null),
});
export const parentProgressSchema = z.object({
  studentId: positiveId,
  fullName: z.string(),
  gradeName: z.string(),
  from: z.string(),
  to: z.string(),
  skills: z.array(parentSkillProgressSchema),
  activities: z.array(parentActivitySchema),
  assignments: z.array(parentAssignmentSchema),
});
export const parentReportSchema = z.object({
  studentId: positiveId,
  from: z.string(),
  to: z.string(),
  practiceAttempts: z.number().int().nonnegative(),
  practiceCorrect: z.number().int().nonnegative(),
  practiceAccuracyPercent: z.number().nullable(),
  hintUses: z.number().int().nonnegative(),
  completedAssessments: z.number().int().nonnegative(),
  assessmentCorrect: z.number().int().nonnegative(),
  assessmentQuestions: z.number().int().nonnegative(),
  assessmentAccuracyPercent: z.number().nullable(),
  assignedWork: z.number().int().nonnegative(),
  completedWork: z.number().int().nonnegative(),
  studyTimeMs: z.number().int().nonnegative(),
  skills: z.array(parentSkillProgressSchema),
  aiSupportUses: z.number().int().nonnegative().default(0),
});
export const parentMasteryPointSchema = z.object({
  sessionId: positiveId,
  completedAt: z.string(),
  masteryLevel: z.string(),
  correctCount: z.number().int().nonnegative(),
  questionCount: z.number().int().nonnegative(),
  normalizedScore: z.number(),
});
export const parentSkillHistorySchema = z.object({
  studentId: positiveId,
  skillCode: z.string(),
  skillName: z.string(),
  currentMasteryLevel: z.string(),
  currentMasteryScore: z.number(),
  from: z.string(),
  to: z.string(),
  practice: z.array(parentActivitySchema),
  assessments: z.array(parentActivitySchema),
  masteryHistory: z.array(parentMasteryPointSchema),
});

export const redeemParentLinkSchema = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
