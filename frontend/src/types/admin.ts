import type { infer as Infer } from "zod";
import type {
  adminAiTutorConfigCurrentSchema,
  adminAiTutorConfigVersionSchema,
  adminAiTutorGradeOptionSchema,
  adminAiTutorGuardrailSchema,
  adminAiTutorMetricsSchema,
  adminAiTutorSkillMetricSchema,
  adminAiTutorSkillOptionSchema,
  adminAiTutorTokenUsageSchema,
  adminAiTutorTopicOptionSchema,
  adminAiTutorUserTokenUsageItemSchema,
  adminAuditLogItemSchema,
  adminAuditLogPageSchema,
  adminCurriculumOverviewSchema,
  adminCurriculumSkillSchema,
  adminDashboardSummarySchema,
  adminErrorTypeSchema,
  adminExerciseHintSchema,
  adminExerciseLessonLinkSchema,
  adminExerciseLessonOptionSchema,
  adminExerciseReferencesSchema,
  adminExerciseSchema,
  adminExerciseSkillLinkSchema,
  adminExerciseSkillOptionSchema,
  adminExerciseValidationResultSchema,
  adminExerciseVersionSchema,
  adminGradeSchema,
  adminLessonSchema,
  adminLessonSkillLinkSchema,
  adminMaterialComponentSchema,
  adminMaterialLessonRefSchema,
  adminMaterialReferencesSchema,
  adminMaterialSchema,
  adminMaterialSkillRefSchema,
  adminOutcomeSchema,
  adminRoleSchema,
  adminSkillOptionSchema,
  adminSubjectSchema,
  adminTopicSchema,
  adminUserStatusSchema,
  adminUserSummarySchema,
  authorableExerciseTypeSchema,
  createAdminErrorTypeSchema,
  exerciseDifficultySchema,
  exerciseHintTypeSchema,
  exerciseStatusSchema,
  lessonSkillRoleSchema,
  mappedSkillSchema,
  materialComponentTypeSchema,
  materialStatusSchema,
  materialTypeSchema,
  publishStatusSchema,
  reviewTeacherApprovalSchema,
  skillReviewStatusSchema,
  subjectStatusSchema,
  teacherApprovalStatusSchema,
  updateAdminErrorTypeSchema,
  updateAdminUserRoleSchema,
  updateAdminUserStatusSchema,
  updateErrorTypeSkillsSchema,
} from "../schemas/admin";

export type AdminRole = Infer<typeof adminRoleSchema>;
export type AdminUserStatus = Infer<typeof adminUserStatusSchema>;
export type TeacherApprovalStatus = Infer<typeof teacherApprovalStatusSchema>;
export type AdminUserSummary = Infer<typeof adminUserSummarySchema>;
export type UpdateAdminUserStatusRequest = Infer<typeof updateAdminUserStatusSchema>;
export type UpdateAdminUserRoleRequest = Infer<typeof updateAdminUserRoleSchema>;
export type ReviewTeacherApprovalRequest = Infer<typeof reviewTeacherApprovalSchema>;

export type MappedSkill = Infer<typeof mappedSkillSchema>;
export type AdminErrorType = Infer<typeof adminErrorTypeSchema>;
export type AdminSkillOption = Infer<typeof adminSkillOptionSchema>;
export type CreateAdminErrorTypeRequest = Infer<typeof createAdminErrorTypeSchema>;
export type UpdateAdminErrorTypeRequest = Infer<typeof updateAdminErrorTypeSchema>;
export type UpdateErrorTypeSkillsRequest = Infer<typeof updateErrorTypeSkillsSchema>;

export type PublishStatus = Infer<typeof publishStatusSchema>;
export type SkillReviewStatus = Infer<typeof skillReviewStatusSchema>;
export type SubjectStatus = Infer<typeof subjectStatusSchema>;
export type LessonSkillRole = Infer<typeof lessonSkillRoleSchema>;
export type AdminGrade = Infer<typeof adminGradeSchema>;
export type AdminSubject = Infer<typeof adminSubjectSchema>;
export type AdminTopic = Infer<typeof adminTopicSchema>;
export type AdminOutcome = Infer<typeof adminOutcomeSchema>;
export type AdminCurriculumSkill = Infer<typeof adminCurriculumSkillSchema>;
export type AdminLessonSkillLink = Infer<typeof adminLessonSkillLinkSchema>;
export type AdminLesson = Infer<typeof adminLessonSchema>;
export type AdminCurriculumOverview = Infer<typeof adminCurriculumOverviewSchema>;

export type MaterialType = Infer<typeof materialTypeSchema>;
export type MaterialStatus = Infer<typeof materialStatusSchema>;
export type MaterialComponentType = Infer<typeof materialComponentTypeSchema>;
export type AdminMaterialComponent = Infer<typeof adminMaterialComponentSchema>;
export type AdminMaterialLessonRef = Infer<typeof adminMaterialLessonRefSchema>;
export type AdminMaterialSkillRef = Infer<typeof adminMaterialSkillRefSchema>;
export type AdminMaterial = Infer<typeof adminMaterialSchema>;
export type AdminMaterialReferences = Infer<typeof adminMaterialReferencesSchema>;

export type ExerciseDifficulty = Infer<typeof exerciseDifficultySchema>;
export type ExerciseStatus = Infer<typeof exerciseStatusSchema>;
export type ExerciseHintType = Infer<typeof exerciseHintTypeSchema>;
export type AuthorableExerciseType = Infer<typeof authorableExerciseTypeSchema>;
export type AdminExerciseHint = Infer<typeof adminExerciseHintSchema>;
export type AdminExerciseVersion = Infer<typeof adminExerciseVersionSchema>;
export type AdminExerciseSkillLink = Infer<typeof adminExerciseSkillLinkSchema>;
export type AdminExerciseLessonLink = Infer<typeof adminExerciseLessonLinkSchema>;
export type AdminExercise = Infer<typeof adminExerciseSchema>;
export type AdminExerciseSkillOption = Infer<typeof adminExerciseSkillOptionSchema>;
export type AdminExerciseLessonOption = Infer<typeof adminExerciseLessonOptionSchema>;
export type AdminExerciseReferences = Infer<typeof adminExerciseReferencesSchema>;
export type AdminExerciseValidationResult = Infer<typeof adminExerciseValidationResultSchema>;

export type AdminAiTutorConfigVersion = Infer<typeof adminAiTutorConfigVersionSchema>;
export type AdminAiTutorGradeOption = Infer<typeof adminAiTutorGradeOptionSchema>;
export type AdminAiTutorTopicOption = Infer<typeof adminAiTutorTopicOptionSchema>;
export type AdminAiTutorSkillOption = Infer<typeof adminAiTutorSkillOptionSchema>;
export type AdminAiTutorGuardrail = Infer<typeof adminAiTutorGuardrailSchema>;
export type AdminAiTutorConfigCurrent = Infer<typeof adminAiTutorConfigCurrentSchema>;
export type AdminAiTutorSkillMetric = Infer<typeof adminAiTutorSkillMetricSchema>;
export type AdminAiTutorMetrics = Infer<typeof adminAiTutorMetricsSchema>;
export type AdminAiTutorUserTokenUsageItem = Infer<typeof adminAiTutorUserTokenUsageItemSchema>;
export type AdminAiTutorTokenUsage = Infer<typeof adminAiTutorTokenUsageSchema>;
export type AdminAuditLogItem = Infer<typeof adminAuditLogItemSchema>;
export type AdminAuditLogPage = Infer<typeof adminAuditLogPageSchema>;
export type AdminDashboardSummary = Infer<typeof adminDashboardSummarySchema>;
