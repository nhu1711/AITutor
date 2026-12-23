import type { infer as Infer } from "zod";
import type {
  assignmentStudentStatusSchema,
  createTeacherAssessmentSchema,
  createTeacherAssignmentSchema,
  createTeacherClassSchema,
  enrollTeacherStudentSchema,
  teacherAssignmentSchema,
  teacherClassProgressSchema,
  teacherSkillMasterySchema,
  teacherClassSchema,
  teacherContentSchema,
  teacherContentPreviewSchema,
  teacherCurriculumLessonSchema,
  teacherEvidenceGroupSchema,
  teacherEvidenceOccurrenceSchema,
  teacherAttemptReviewSchema,
  teacherDifficultyGroupSchema,
  teacherGradeSchema,
  teacherLearningSnapshotSchema,
  teacherMaterialPreviewSchema,
  teacherRecommendationReviewResultSchema,
  teacherRecommendationSchema,
  teacherSkillHistorySchema,
  teacherStudentSchema,
  updateTeacherPracticeAssignmentSchema,
  updateTeacherClassSchema,
  reviewTeacherRecommendationSchema,
  batchReviewTeacherRecommendationSchema,
  teacherBatchRecommendationReviewResultSchema,
} from "../schemas/teacher";

export type TeacherGrade = Infer<typeof teacherGradeSchema>;
export type TeacherClass = Infer<typeof teacherClassSchema>;
export type TeacherStudent = Infer<typeof teacherStudentSchema>;
export type TeacherContent = Infer<typeof teacherContentSchema>;
export type TeacherContentPreview = Infer<typeof teacherContentPreviewSchema>;
export type TeacherCurriculumLesson = Infer<typeof teacherCurriculumLessonSchema>;
export type TeacherMaterialPreview = Infer<typeof teacherMaterialPreviewSchema>;
export type TeacherAssignment = Infer<typeof teacherAssignmentSchema>;
export type AssignmentStudentStatus = Infer<typeof assignmentStudentStatusSchema>;
export type TeacherClassProgress = Infer<typeof teacherClassProgressSchema>;
export type TeacherSkillMastery = Infer<typeof teacherSkillMasterySchema>;
export type TeacherStudentProgress = TeacherClassProgress["students"][number];
export type TeacherProgressFilters = {
  skillCode?: string;
  activity?: "PRACTICE" | "ASSESSMENT";
  from?: string;
  to?: string;
};
export type TeacherEvidenceGroup = Infer<typeof teacherEvidenceGroupSchema>;
export type TeacherEvidenceOccurrence = Infer<typeof teacherEvidenceOccurrenceSchema>;
export type TeacherAttemptReview = Infer<typeof teacherAttemptReviewSchema>;
export type TeacherDifficultyGroup = Infer<typeof teacherDifficultyGroupSchema>;
export type TeacherRecommendation = Infer<typeof teacherRecommendationSchema>;
export type TeacherLearningSnapshot = Infer<typeof teacherLearningSnapshotSchema>;
export type TeacherSkillHistory = Infer<typeof teacherSkillHistorySchema>;
export type TeacherRecommendationReviewResult = Infer<typeof teacherRecommendationReviewResultSchema>;
export type TeacherBatchRecommendationReviewResult = Infer<typeof teacherBatchRecommendationReviewResultSchema>;
/** Optional reporting period; `to` is exclusive. Mastery is always the current level. */
export type TeacherLearningPeriod = { from?: string; to?: string };

export type CreateTeacherClassRequest = Infer<typeof createTeacherClassSchema>;
export type UpdateTeacherClassRequest = Infer<typeof updateTeacherClassSchema>;
export type EnrollTeacherStudentRequest = Infer<typeof enrollTeacherStudentSchema>;
export type CreateTeacherAssignmentRequest = Infer<typeof createTeacherAssignmentSchema>;
export type UpdateTeacherPracticeAssignmentRequest = Infer<typeof updateTeacherPracticeAssignmentSchema>;
export type CreateTeacherAssessmentRequest = Infer<typeof createTeacherAssessmentSchema>;
export type ReviewTeacherRecommendationRequest = Infer<typeof reviewTeacherRecommendationSchema>;
export type BatchReviewTeacherRecommendationRequest = Infer<typeof batchReviewTeacherRecommendationSchema>;
