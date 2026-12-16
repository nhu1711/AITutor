import { z } from "zod";

const nullableText = z.string().nullable();
const positiveId = z.number().int().positive();

export const adminRoleSchema = z.enum(["STUDENT", "TEACHER", "PARENT", "ADMIN"]);
export const adminUserStatusSchema = z.enum(["ACTIVE", "INACTIVE", "LOCKED"]);
export const teacherApprovalStatusSchema = z.enum([
  "NOT_APPLICABLE",
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const adminUserSummarySchema = z.object({
  id: positiveId,
  username: z.string(),
  email: nullableText,
  fullName: nullableText,
  role: adminRoleSchema,
  status: adminUserStatusSchema,
  gradeId: positiveId.nullable(),
  gradeName: nullableText,
  emailVerified: z.boolean(),
  teacherApprovalStatus: teacherApprovalStatusSchema,
  teacherReviewedAt: nullableText,
  teacherReviewedBy: nullableText,
  createdAt: nullableText,
});

export const updateAdminUserStatusSchema = z.object({
  status: adminUserStatusSchema,
});

export const updateAdminUserRoleSchema = z.object({
  role: adminRoleSchema,
});

export const reviewTeacherApprovalSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export const mappedSkillSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  topicName: nullableText,
});

export const adminErrorTypeSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  description: nullableText,
  evidenceCount: z.number().int().nonnegative(),
  skills: z.array(mappedSkillSchema),
});

export const adminSkillOptionSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  topicName: nullableText,
  reviewStatus: z.string(),
});

export const createAdminErrorTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã lỗi cần ít nhất 2 ký tự.")
    .max(40, "Mã lỗi tối đa 40 ký tự.")
    .regex(/^[A-Za-z0-9_]+$/, "Mã lỗi chỉ gồm chữ, số và dấu gạch dưới."),
  name: z.string().trim().min(1, "Vui lòng nhập tên loại lỗi.").max(200),
  description: z.string().trim().max(1000).optional(),
  skillIds: z.array(positiveId).optional(),
});

export const updateAdminErrorTypeSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên loại lỗi.").max(200),
  description: z.string().trim().max(1000).optional(),
});

export const updateErrorTypeSkillsSchema = z.object({
  skillIds: z.array(positiveId),
});

// UC-24: Curriculum management
export const publishStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const skillReviewStatusSchema = z.enum([
  "DRAFT",
  "TEACHER_REVIEWED",
  "APPROVED",
  "DEPRECATED",
]);
export const subjectStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);
export const lessonSkillRoleSchema = z.enum(["PRIMARY", "SUPPORTING"]);

export const adminGradeSchema = z.object({
  id: positiveId,
  gradeNumber: z.number().int(),
  name: z.string(),
});

export const adminSubjectSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
  description: nullableText,
  status: subjectStatusSchema,
  gradeIds: z.array(positiveId),
});

export const adminTopicSchema = z.object({
  id: positiveId,
  gradeId: positiveId,
  gradeName: z.string(),
  subjectId: positiveId,
  subjectCode: z.string(),
  subjectName: z.string(),
  code: z.string(),
  name: z.string(),
  description: nullableText,
  orderIndex: z.number().int().nonnegative(),
  status: publishStatusSchema,
});

export const adminOutcomeSchema = z.object({
  id: positiveId,
  gradeId: positiveId,
  subjectId: positiveId,
  code: z.string(),
  description: z.string(),
  sourceDocument: z.string(),
  sourcePage: nullableText,
});

export const adminCurriculumSkillSchema = z.object({
  id: positiveId,
  gradeId: positiveId,
  subjectId: positiveId,
  code: z.string(),
  name: z.string(),
  description: nullableText,
  observableIndicator: nullableText,
  evidenceExample: nullableText,
  reviewStatus: skillReviewStatusSchema,
  outcomeIds: z.array(positiveId),
  prerequisiteSkillIds: z.array(positiveId),
});

export const adminLessonSkillLinkSchema = z.object({
  skillId: positiveId,
  skillCode: z.string(),
  skillName: z.string(),
  role: lessonSkillRoleSchema,
});

export const adminLessonSchema = z.object({
  id: positiveId,
  topicId: positiveId,
  topicCode: z.string(),
  topicName: z.string(),
  code: z.string(),
  title: z.string(),
  description: nullableText,
  orderIndex: z.number().int().nonnegative(),
  status: publishStatusSchema,
  version: positiveId,
  skills: z.array(adminLessonSkillLinkSchema),
});

export const adminCurriculumOverviewSchema = z.object({
  grades: z.array(adminGradeSchema),
  subjects: z.array(adminSubjectSchema),
  topics: z.array(adminTopicSchema),
  outcomes: z.array(adminOutcomeSchema),
  skills: z.array(adminCurriculumSkillSchema),
  lessons: z.array(adminLessonSchema),
});

// UC-25: Learning materials management
export const materialTypeSchema = z.enum([
  "TEXT",
  "IMAGE",
  "VIDEO",
  "AUDIO",
  "MULTIMEDIA",
  "INTERACTIVE",
  "LINK",
]);
export const materialStatusSchema = z.enum(["DRAFT", "APPROVED", "ARCHIVED"]);
export const materialOriginSchema = z.enum(["EDITORIAL", "AI"]);
export const materialComponentTypeSchema = z.enum([
  "TEXT",
  "IMAGE",
  "VIDEO",
  "AUDIO",
  "TTS",
  "INTERACTIVE",
  "EMBED",
]);

export const adminMaterialComponentSchema = z.object({
  id: positiveId,
  componentType: materialComponentTypeSchema,
  orderIndex: z.number().int().nonnegative(),
  text: nullableText,
  mediaResourceId: positiveId.nullable(),
  storageUrl: nullableText,
  mimeType: nullableText,
  altText: nullableText,
  transcript: nullableText,
  durationSeconds: z.number().nullable(),
  rightsNote: nullableText,
});

export const adminMaterialLessonRefSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  topicName: nullableText,
  orderIndex: z.number().int().nonnegative().nullable().optional(),
});

export const adminMaterialSkillRefSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
});

export const adminMaterialSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  materialType: materialTypeSchema,
  description: nullableText,
  origin: materialOriginSchema,
  status: materialStatusSchema,
  version: positiveId,
  createdAt: nullableText,
  referencedCount: z.number().int().nonnegative().default(0),
  components: z.array(adminMaterialComponentSchema),
  lessons: z.array(adminMaterialLessonRefSchema),
  skills: z.array(adminMaterialSkillRefSchema),
});

export const adminMaterialReferencesSchema = z.object({
  lessons: z.array(adminMaterialLessonRefSchema),
  skills: z.array(adminMaterialSkillRefSchema),
});

// UC-26: Exercise bank management
export const exerciseDifficultySchema = z.enum(["EASY", "MEDIUM", "HARD"]);
export const exerciseStatusSchema = z.enum(["DRAFT", "APPROVED", "ARCHIVED"]);
export const exerciseOriginSchema = z.enum(["EDITORIAL", "AI"]);
export const exerciseHintTypeSchema = z.enum([
  "TEXT",
  "AUDIO",
  "VISUAL",
  "ACTION",
  "MULTIMODAL",
]);
export const authorableExerciseTypeSchema = z.enum([
  "MULTIPLE_CHOICE",
  "TAP_TO_COUNT",
  "DRAG_DROP",
  "FILL_BLANK",
  "ORDERING",
  "MATCHING",
  "SORTING",
  "PLACE_VALUE",
]);

export const adminExerciseHintSchema = z.object({
  id: positiveId,
  level: z.number().int().min(1).max(5),
  hintType: z.string(),
  text: z.string(),
  source: z.string(),
  status: z.string(),
});

export const adminExerciseVersionSchema = z.object({
  id: positiveId,
  versionNumber: positiveId,
  questionData: z.record(z.string(), z.unknown()),
  answerKey: z.record(z.string(), z.unknown()),
  gradingRule: z.record(z.string(), z.unknown()),
  createdAt: nullableText,
  published: z.boolean(),
  currentPublication: z.boolean(),
  publishedAt: nullableText,
  attemptCount: z.number().int().nonnegative(),
  assessmentSetCount: z.number().int().nonnegative(),
  hints: z.array(adminExerciseHintSchema),
});

export const adminExerciseSkillLinkSchema = z.object({
  skillId: positiveId,
  skillCode: z.string(),
  skillName: z.string(),
  weight: z.number(),
});

export const adminExerciseLessonLinkSchema = z.object({
  lessonId: positiveId,
  lessonCode: z.string(),
  lessonTitle: z.string(),
  topicName: nullableText,
  orderIndex: z.number().int().nonnegative(),
});

export const adminExerciseSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  exerciseType: z.string(),
  interactionType: z.string(),
  difficulty: exerciseDifficultySchema,
  status: exerciseStatusSchema,
  origin: exerciseOriginSchema,
  instructionAudioText: nullableText,
  createdAt: nullableText,
  lockedForInPlaceEdit: z.boolean(),
  lockReason: nullableText,
  latestVersionNumber: z.number().int().nonnegative(),
  hasPublishedVersion: z.boolean(),
  totalAttempts: z.number().int().nonnegative(),
  skills: z.array(adminExerciseSkillLinkSchema),
  lessons: z.array(adminExerciseLessonLinkSchema),
  versions: z.array(adminExerciseVersionSchema),
});

export const adminExerciseSkillOptionSchema = z.object({
  id: positiveId,
  code: z.string(),
  name: z.string(),
});

export const adminExerciseLessonOptionSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  topicName: nullableText,
});

export const adminExerciseReferencesSchema = z.object({
  skills: z.array(adminExerciseSkillOptionSchema),
  lessons: z.array(adminExerciseLessonOptionSchema),
  authorableTypes: z.array(z.string()),
  publisherWorkflowAvailable: z.boolean(),
  publisherBlockedReason: z.string(),
});

export const adminExerciseValidationResultSchema = z.object({
  valid: z.boolean(),
  errors: z.array(z.string()),
});

// UC-28: AI Tutor configuration management
export const aiTutorDisableModeSchema = z.enum(["NONE", "NORMAL_DISABLE", "EMERGENCY_DISABLE"]);
export const aiTutorStrategySchema = z.enum([
  "DIAGNOSTIC_QUESTION",
  "GUIDING_QUESTION",
  "FOCUSED_HINT",
  "STEP_BY_STEP_SCAFFOLDING",
  "CONCEPTUAL_EXPLANATION",
]);

export const adminAiTutorConfigVersionSchema = z.object({
  id: positiveId,
  versionNumber: positiveId,
  enabled: z.boolean(),
  disableMode: aiTutorDisableModeSchema,
  emergencyDisabled: z.boolean(),
  allowedGradeIds: z.array(positiveId),
  allowedTopicIds: z.array(positiveId),
  allowedSkillCodes: z.array(z.string()),
  maxSupportLevel: z.number().int().min(1).max(3),
  allowedStrategies: z.array(z.string()),
  maxTurnsPerAttempt: z.number().int().min(1).max(20),
  maxStudentMessageChars: z.number().int().min(50).max(1000),
  timeoutMs: z.number().int().min(1000).max(30000),
  allowApprovedHintFallback: z.boolean(),
  changeSummary: nullableText,
  updatedById: positiveId.nullable(),
  updatedByEmail: nullableText,
  createdAt: nullableText,
  active: z.boolean(),
});

export const adminAiTutorGradeOptionSchema = z.object({
  id: positiveId,
  gradeNumber: z.number().int(),
  name: z.string(),
});

export const adminAiTutorTopicOptionSchema = z.object({
  id: positiveId,
  gradeId: positiveId,
  code: z.string(),
  name: z.string(),
});

export const adminAiTutorSkillOptionSchema = z.object({
  id: positiveId,
  gradeId: positiveId,
  code: z.string(),
  name: z.string(),
  reviewStatus: z.string(),
});

export const adminAiTutorGuardrailSchema = z.object({
  code: z.string(),
  title: z.string(),
  description: z.string(),
});

export const adminAiTutorConfigCurrentSchema = z.object({
  activeConfig: adminAiTutorConfigVersionSchema,
  emergencyDisabled: z.boolean(),
  grades: z.array(adminAiTutorGradeOptionSchema),
  topics: z.array(adminAiTutorTopicOptionSchema),
  skills: z.array(adminAiTutorSkillOptionSchema),
  supportedStrategies: z.array(z.string()),
  mandatoryGuardrails: z.array(adminAiTutorGuardrailSchema),
});

export const adminAiTutorSkillMetricSchema = z.object({
  skillCode: z.string(),
  skillName: z.string(),
  sessionCount: z.number().int().nonnegative(),
  interactionCount: z.number().int().nonnegative(),
});

export const adminAiTutorMetricsSchema = z.object({
  totalSessions: z.number().int().nonnegative(),
  totalResponses: z.number().int().nonnegative(),
  aiGeneratedCount: z.number().int().nonnegative(),
  fallbackCount: z.number().int().nonnegative(),
  safetyBlockedCount: z.number().int().nonnegative(),
  outOfScopeCount: z.number().int().nonnegative(),
  unavailableCount: z.number().int().nonnegative(),
  avgLatencyMs: z.number().int().nonnegative(),
  topSkills: z.array(adminAiTutorSkillMetricSchema),
});

export const adminAiTutorUserTokenUsageItemSchema = z.object({
  userId: z.number().int().positive(),
  maskedLabel: z.string(),
  fullName: z.string(),
  username: z.string(),
  role: z.string(),
  sessionCount: z.number().int().nonnegative(),
  interactionCount: z.number().int().nonnegative(),
  promptTokens: z.number().int().nonnegative(),
  candidateTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});

export const adminAiTutorTokenUsageSchema = z.object({
  totalPromptTokens: z.number().int().nonnegative(),
  totalCandidateTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
  activeAiUsers: z.number().int().nonnegative(),
  users: z.array(adminAiTutorUserTokenUsageItemSchema),
});

export const adminAuditLogItemSchema = z.object({
  id: z.number().int().positive(),
  actorUserId: z.number().int().nullable(),
  actorFullName: z.string().nullable(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  metadataJson: z.string(),
  createdAt: z.string(),
});

export const adminAuditLogPageSchema = z.object({
  items: z.array(adminAuditLogItemSchema),
  totalCount: z.number().int().nonnegative(),
  page: z.number().int().nonnegative(),
  pageSize: z.number().int().positive(),
  totalPages: z.number().int().positive(),
});

export const adminDashboardSummarySchema = z.object({
  totalUsers: z.number().int().nonnegative(),
  activeStudents: z.number().int().nonnegative(),
  pendingTeachers: z.number().int().nonnegative(),
  publishedLessons: z.number().int().nonnegative(),
  approvedMaterials: z.number().int().nonnegative(),
  publishedAssessmentSets: z.number().int().nonnegative(),
  aiTutorEnabled: z.boolean(),
  aiTutorEmergencyDisabled: z.boolean(),
  totalAiSessions: z.number().int().nonnegative(),
  totalAiTokens: z.number().int().nonnegative(),
  recentAuditLogs: z.array(adminAuditLogItemSchema),
});
