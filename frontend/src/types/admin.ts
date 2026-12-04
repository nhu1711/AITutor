import type { infer as Infer } from "zod";
import type {
  adminCurriculumOverviewSchema,
  adminCurriculumSkillSchema,
  adminErrorTypeSchema,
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
  createAdminErrorTypeSchema,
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
