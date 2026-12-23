import { api } from "../../../api/client";
import { z } from "zod";
import type {
  BatchReviewTeacherRecommendationRequest,
  CreateTeacherAssessmentRequest,
  CreateTeacherAssignmentRequest,
  CreateTeacherClassRequest,
  EnrollTeacherStudentRequest,
  ReviewTeacherRecommendationRequest,
  TeacherLearningPeriod,
  TeacherProgressFilters,
  UpdateTeacherPracticeAssignmentRequest,
  UpdateTeacherClassRequest,
} from "../../../types/teacher";
import {
  assignmentStudentStatusSchema,
  batchReviewTeacherRecommendationSchema,
  createTeacherAssessmentSchema,
  createTeacherAssignmentSchema,
  updateTeacherPracticeAssignmentSchema,
  createTeacherClassSchema,
  enrollTeacherStudentSchema,
  reviewTeacherRecommendationSchema,
  teacherAssignmentSchema,
  teacherBatchRecommendationReviewResultSchema,
  teacherClassProgressSchema,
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
  teacherSkillMasterySchema,
  teacherRecommendationReviewResultSchema,
  teacherRecommendationSchema,
  teacherSkillHistorySchema,
  teacherStudentSchema,
  updateTeacherClassSchema,
} from "../../../schemas/teacher";
const root = "/teacher";
const periodQuery = (period: TeacherLearningPeriod = {}) => {
  const params = new URLSearchParams();
  if (period.from) params.set("from", period.from);
  if (period.to) params.set("to", period.to);
  return params.size ? `?${params.toString()}` : "";
};
async function parsed<T>(path: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>, options?: Parameters<typeof api>[1]): Promise<T> {
  return schema.parse(await api<unknown>(path, options));
}

export const teacherApi = {
  account: () => parsed(`${root}/account`, z.object({ fullName: z.string().nullable() })),
  grades: () => parsed(`${root}/grades`, z.array(teacherGradeSchema)),
  classes: () => parsed(`${root}/classes`, z.array(teacherClassSchema)),
  createClass: async (body: CreateTeacherClassRequest) =>
    parsed(`${root}/classes`, teacherClassSchema, { method: "POST", body: createTeacherClassSchema.parse(body) }),
  updateClass: async (id: number, body: UpdateTeacherClassRequest) =>
    parsed(`${root}/classes/${id}`, teacherClassSchema, { method: "PUT", body: updateTeacherClassSchema.parse(body) }),
  students: (id: number) => parsed(`${root}/classes/${id}/students`, z.array(teacherStudentSchema)),
  enroll: async (id: number, username: EnrollTeacherStudentRequest["username"]) =>
    parsed(`${root}/classes/${id}/students`, teacherStudentSchema, { method: "POST", body: enrollTeacherStudentSchema.parse({ username }) }),
  removeStudent: (id: number, studentId: number) =>
    api<void>(`${root}/classes/${id}/students/${studentId}`, { method: "DELETE" }),
  content: (id: number) => parsed(`${root}/classes/${id}/content`, z.array(teacherContentSchema)),
  curriculum: (id: number) => parsed(`${root}/classes/${id}/curriculum`, z.array(teacherCurriculumLessonSchema)),
  materialPreview: (classId: number, materialId: number) =>
    parsed(`${root}/classes/${classId}/materials/${materialId}/preview`, teacherMaterialPreviewSchema),
  contentPreview: (classId: number, contentId: number, kind: "EXERCISE" | "ASSESSMENT") =>
    parsed(`${root}/classes/${classId}/content/${contentId}/preview?kind=${kind}`, teacherContentPreviewSchema),
  assignments: (id: number) => parsed(`${root}/classes/${id}/assignments`, z.array(teacherAssignmentSchema)),
  assignmentStatus: (id: number) => parsed(`${root}/assignments/${id}/students`, z.array(assignmentStudentStatusSchema)),
  createAssignment: async (body: CreateTeacherAssignmentRequest, confirmedSimilar = false) =>
    parsed(`${root}/assignments?confirmedSimilar=${confirmedSimilar}`, teacherAssignmentSchema,
      { method: "POST", body: createTeacherAssignmentSchema.parse(body) }),
  updatePracticeAssignment: async (id: number, body: UpdateTeacherPracticeAssignmentRequest,
      confirmedSimilar = false) =>
    parsed(`${root}/assignments/${id}?confirmedSimilar=${confirmedSimilar}`, teacherAssignmentSchema,
      { method: "PUT", body: updateTeacherPracticeAssignmentSchema.parse(body) }),
  closeAssignment: (id: number) =>
    parsed(`${root}/assignments/${id}/close`, teacherAssignmentSchema, { method: "POST" }),
  createAssessment: async (body: CreateTeacherAssessmentRequest, confirmedSimilar = false) =>
    parsed(`${root}/assessments?confirmedSimilar=${confirmedSimilar}`, teacherAssignmentSchema,
      { method: "POST", body: createTeacherAssessmentSchema.parse(body) }),
  skillMastery: (id: number) => parsed(`${root}/classes/${id}/skill-mastery`, z.array(teacherSkillMasterySchema)),
  classProgress: (id: number, filters: TeacherProgressFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.skillCode) params.set("skillCode", filters.skillCode);
    if (filters.activity) params.set("activity", filters.activity);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    const query = params.size ? `?${params.toString()}` : "";
    return parsed(`${root}/classes/${id}/progress${query}`, teacherClassProgressSchema);
  },
  evidenceGroups: (id: number) => parsed(`${root}/classes/${id}/evidence-groups`, z.array(teacherEvidenceGroupSchema)),
  difficultyGroups: (id: number) => parsed(`${root}/classes/${id}/difficulty-groups`, z.array(teacherDifficultyGroupSchema)),
  evidenceOccurrences: (classroomId: number, skillCode: string, errorCode: string, studentId: number) =>
    parsed(`${root}/classes/${classroomId}/evidence-groups/${encodeURIComponent(skillCode)}/${encodeURIComponent(errorCode)}/students/${studentId}/occurrences`,
      z.array(teacherEvidenceOccurrenceSchema)),
  attemptReview: (classroomId: number, studentId: number, attemptId: number) =>
    parsed(`${root}/classes/${classroomId}/students/${studentId}/attempts/${attemptId}/review`,
      teacherAttemptReviewSchema),
  recommendations: (id: number) => parsed(`${root}/classes/${id}/recommendations`, z.array(teacherRecommendationSchema)),
  refreshRecommendations: (id: number) => parsed(`${root}/classes/${id}/recommendations/refresh`, z.array(teacherRecommendationSchema), { method: "POST" }),
  reviewRecommendation: async (id: number, body: ReviewTeacherRecommendationRequest, confirmedSimilar = false) =>
    parsed(`${root}/recommendations/${id}/review?confirmedSimilar=${confirmedSimilar}`,
      teacherRecommendationReviewResultSchema, { method: "POST", body: reviewTeacherRecommendationSchema.parse(body) }),
  reviewRecommendationGroup: async (classroomId: number, body: BatchReviewTeacherRecommendationRequest,
      confirmedSimilar = false) =>
    parsed(`${root}/classes/${classroomId}/recommendations/review-batch?confirmedSimilar=${confirmedSimilar}`,
      teacherBatchRecommendationReviewResultSchema,
      { method: "POST", body: batchReviewTeacherRecommendationSchema.parse(body) }),
  studentLearning: (studentId: number, period?: TeacherLearningPeriod) =>
    parsed(`${root}/students/${studentId}/learning${periodQuery(period)}`, teacherLearningSnapshotSchema),
  skillHistory: (studentId: number, code: string, period?: TeacherLearningPeriod) =>
    parsed(`${root}/students/${studentId}/skills/${encodeURIComponent(code)}/history${periodQuery(period)}`,
      teacherSkillHistorySchema),
};
