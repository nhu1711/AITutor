import { z } from "zod";

const nullableText = z.string().nullable();
const positiveId = z.number().int().positive();

export const teacherPreviewExerciseSchema = z.object({
  id: z.string(), versionId: z.string(), representationId: z.string(), code: z.string(),
  title: z.string(), type: z.enum(["MULTIPLE_CHOICE", "TAP_TO_COUNT", "DRAG_DROP", "FILL_BLANK", "ORDERING", "MATCHING", "SORTING", "PLACE_VALUE", "OPS_ACTIVITY", "SPEAK_NUMBER", "WRITE_NUMBER"]),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]), instruction: z.string(), instructionTts: z.string(),
  objects: z.array(z.object({ id: z.string(), label: z.string(), symbol: z.string() })), skillId: z.string(),
}).passthrough();

export const teacherGradeSchema = z.object({ id: positiveId, name: z.string() });
export const teacherClassSchema = z.object({
  id: positiveId,
  name: z.string(),
  classCode: z.string(),
  gradeId: positiveId,
  schoolYear: nullableText,
  studentCount: z.number().int().nonnegative(),
});
export const teacherStudentSchema = z.object({
  id: positiveId,
  username: z.string(),
  fullName: z.string(),
  gradeId: positiveId.nullable(),
});
export const teacherContentSchema = z.object({
  id: positiveId,
  kind: z.enum(["LESSON", "MATERIAL", "EXERCISE", "ASSESSMENT"]),
  code: z.string(),
  title: z.string(),
  gradeId: positiveId,
  subjectName: nullableText.optional(),
  topicName: nullableText.optional(),
  lessonCode: nullableText.optional(),
  lessonTitle: nullableText.optional(),
  skillCode: nullableText.optional(),
  skillName: nullableText.optional(),
  exerciseType: nullableText.optional(),
  activeSetCode: nullableText.optional(),
  activeSetVersion: z.number().int().positive().nullable().optional(),
});
export const teacherCurriculumLessonSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  subjectName: z.string(),
  topicName: z.string(),
});
export const teacherMaterialPreviewSchema = z.object({
  id: positiveId,
  code: z.string(),
  title: z.string(),
  materialType: z.string(),
  description: nullableText,
  components: z.array(z.object({
    componentType: z.string(),
    orderIndex: z.number().int().nonnegative(),
    text: nullableText,
    storageUrl: nullableText,
    altText: nullableText,
    transcript: nullableText,
  })),
});
export const teacherContentPreviewSchema = z.object({
  id: positiveId,
  kind: z.enum(["EXERCISE", "ASSESSMENT"]),
  title: z.string(),
  questions: z.array(z.object({
    id: positiveId,
    code: z.string(),
    title: z.string(),
    versionNumber: positiveId,
    question: z.unknown(),
  })),
});
export const teacherAssignmentSchema = z.object({
  id: positiveId,
  classroomId: positiveId,
  title: z.string(),
  description: nullableText,
  kind: z.enum(["PRACTICE", "ASSESSMENT"]),
  status: z.string(),
  assignedAt: z.string(),
  availableFrom: nullableText,
  dueAt: nullableText,
  contentIds: z.array(positiveId),
  studentIds: z.array(positiveId),
});
export const assignmentStudentStatusSchema = z.object({
  studentId: positiveId,
  fullName: z.string(),
  status: z.enum(["ASSIGNED", "IN_PROGRESS", "COMPLETED"]),
  completedAt: nullableText,
  attemptCount: z.number().int().nonnegative(),
  correctCount: z.number().int().nonnegative(),
});
export const teacherStudentProgressSchema = z.object({
  studentId: positiveId,
  username: z.string(),
  fullName: z.string(),
  masteredSkills: z.number().int().nonnegative(),
  developingSkills: z.number().int().nonnegative(),
  assessedSkills: z.number().int().nonnegative(),
  assignedWork: z.number().int().nonnegative(),
  completedWork: z.number().int().nonnegative(),
  assessmentAccuracyPercent: z.number().nullable(),
  practiceAttempts: z.number().int().nonnegative().default(0),
  practiceCorrect: z.number().int().nonnegative().default(0),
  practiceAccuracyPercent: z.number().nullable().default(null),
  practiceHintUses: z.number().int().nonnegative().default(0),
  practiceAiSupportUses: z.number().int().nonnegative().default(0),
});
export const teacherSkillMasterySchema = z.object({
  skillCode: z.string(),
  skillName: z.string(),
  totalStudents: z.number().int().nonnegative(),
  mastered: z.number().int().nonnegative(),
  nearlyMastered: z.number().int().nonnegative(),
  developing: z.number().int().nonnegative(),
  notStarted: z.number().int().nonnegative(),
});
export const teacherClassProgressSchema = z.object({
  classroomId: positiveId,
  students: z.array(teacherStudentProgressSchema),
});
export const teacherEvidenceGroupSchema = z.object({
  skillCode: z.string(),
  errorCode: z.string(),
  errorName: z.string(),
  occurrences: z.number().int().nonnegative(),
  affectedStudents: z.number().int().nonnegative(),
  students: z.array(z.object({
    studentId: positiveId,
    fullName: z.string(),
    occurrences: z.number().int().nonnegative(),
    attemptCount: z.number().int().nonnegative(),
    lastObservedAt: nullableText,
  })),
});
export const teacherEvidenceOccurrenceSchema = z.object({
  evidenceId: positiveId,
  attemptId: positiveId,
  skillCode: z.string(),
  errorCode: z.string(),
  errorName: z.string(),
  description: nullableText,
  confidence: z.number().nullable(),
  observedAt: z.string(),
  exerciseCode: z.string(),
  exerciseTitle: z.string(),
  exerciseVersion: positiveId,
  context: z.enum(["PRACTICE", "ASSESSMENT"]),
  attemptNumber: positiveId,
  startedAt: nullableText,
  submittedAt: nullableText,
});
export const teacherAttemptReviewSchema = z.object({
  attemptId: positiveId,
  studentId: positiveId,
  exerciseTitle: z.string(),
  context: z.enum(["PRACTICE", "ASSESSMENT"]),
  attemptNumber: positiveId,
  correct: z.boolean(),
  submittedAt: nullableText,
  question: z.unknown(),
  answer: z.unknown(),
  correctAnswer: z.unknown(),
  hints: z.array(z.object({ source: z.string(), content: z.unknown(), requestedAt: z.string() })),
});
export const teacherDifficultyGroupSchema = z.object({
  lessonId: positiveId,
  lessonCode: z.string(),
  lessonTitle: z.string(),
  errorCode: z.string(),
  errorName: z.string(),
  patternStatus: z.enum(["STABLE_PATTERN", "POTENTIAL_DIFFICULTY"]),
  skillCodes: z.array(z.string()),
  occurrences: z.number().int().nonnegative(),
  students: z.array(z.object({
    studentId: positiveId,
    fullName: z.string(),
    attemptCount: z.number().int().nonnegative(),
    occurrences: z.number().int().nonnegative(),
    lastObservedAt: nullableText,
  })),
});
export const teacherRecommendationSchema = z.object({
  id: positiveId,
  studentId: positiveId,
  studentName: z.string(),
  skillCode: z.string(),
  skillName: z.string(),
  type: z.string(),
  reason: z.string(),
  evidenceAttemptCount: z.number().int().nonnegative(),
  masteryLevel: z.string(),
  evidenceObservedAt: nullableText,
  suggestedExerciseId: positiveId,
  suggestedExerciseTitle: z.string(),
  exerciseChoices: z.array(z.object({ id: positiveId, title: z.string() })),
  status: z.string(),
  assignmentId: positiveId.nullable(),
});
export const teacherLearningSnapshotSchema = z.object({
  studentId: positiveId,
  skills: z.array(z.object({
    skillCode: z.string(),
    skillName: z.string(),
    masteryLevel: z.string(),
    practiceAttempts: z.number().int().nonnegative(),
    practiceCorrect: z.number().int().nonnegative(),
    practiceHintUses: z.number().int().nonnegative(),
    completedAssessments: z.number().int().nonnegative(),
    latestAssessmentCorrect: z.number().int().nonnegative().nullable(),
    latestAssessmentTotal: z.number().int().nonnegative().nullable(),
    latestAssessedAt: nullableText,
    evidenceStatus: z.string(),
    suggestedAction: z.string(),
    explanation: z.string(),
    practiceAiSupportUses: z.number().int().nonnegative().default(0),
  })),
  from: nullableText.optional(),
  to: nullableText.optional(),
});
const teacherAttemptHistorySchema = z.object({
  attemptId: positiveId,
  exerciseCode: z.string(),
  exerciseVersion: positiveId,
  context: z.string(),
  attemptNumber: positiveId,
  correct: z.boolean(),
  hintCount: z.number().int().nonnegative(),
  startedAt: nullableText,
  submittedAt: nullableText,
  elapsedMs: z.number().int().nonnegative().nullable(),
  aiSupportCount: z.number().int().nonnegative().default(0),
});

export const teacherSkillHistorySchema = z.object({
  studentId: positiveId,
  skillCode: z.string(),
  practice: z.array(teacherAttemptHistorySchema),
  assessments: z.array(z.object({
    sessionId: positiveId,
    attemptNumber: positiveId,
    correctCount: z.number().int().nonnegative(),
    totalCount: z.number().int().nonnegative(),
    startedAt: nullableText,
    completedAt: nullableText,
    elapsedMs: z.number().int().nonnegative().nullable(),
    attempts: z.array(teacherAttemptHistorySchema),
  })),
  evidencedErrors: z.array(z.object({
    code: z.string(),
    name: z.string(),
    count: z.number().int().nonnegative(),
    lastObservedAt: nullableText,
  })),
  from: nullableText.optional(),
  to: nullableText.optional(),
});
export const teacherRecommendationReviewResultSchema = z.object({
  recommendationId: positiveId,
  status: z.string(),
  assignmentId: positiveId.nullable(),
});
export const teacherBatchRecommendationReviewResultSchema = z.object({
  recommendationIds: z.array(positiveId),
  status: z.string(),
  assignmentId: positiveId.nullable(),
});

export const createTeacherClassSchema = z.object({
  name: z.string().trim().min(1).max(120),
  gradeId: positiveId,
  schoolYear: z.string().max(15).optional(),
});
export const updateTeacherClassSchema = z.object({
  name: z.string().trim().min(1).max(120),
  schoolYear: z.string().max(15).optional(),
});
export const enrollTeacherStudentSchema = z.object({ username: z.string().trim().min(1).max(80) });
export const createTeacherAssignmentSchema = z.object({
  classroomId: positiveId,
  title: z.string().trim().min(1).max(150),
  description: z.string().max(1000).optional(),
  kind: z.enum(["PRACTICE", "ASSESSMENT"]),
  contentIds: z.array(positiveId).min(1),
  studentIds: z.array(positiveId).min(1),
  availableFrom: z.string().optional(),
  dueAt: z.string().optional(),
});
export const updateTeacherPracticeAssignmentSchema = z.object({
  classroomId: positiveId,
  title: z.string().trim().min(1).max(150),
  description: z.string().max(1000).optional(),
  contentIds: z.array(positiveId).min(1),
  studentIds: z.array(positiveId).min(1),
  availableFrom: z.string().optional(),
  dueAt: z.string().optional(),
});
export const createTeacherAssessmentSchema = z.object({
  classroomId: positiveId,
  title: z.string().trim().min(1).max(150),
  description: z.string().max(1000).optional(),
  exerciseIds: z.array(positiveId).min(1),
  studentIds: z.array(positiveId).min(1),
  availableFrom: z.string().optional(),
  dueAt: z.string().min(1),
});
export const reviewTeacherRecommendationSchema = z.object({
  decision: z.enum(["ACCEPTED", "MODIFIED", "REJECTED"]),
  exerciseId: positiveId.optional(),
  title: z.string().max(150).optional(),
  availableFrom: z.string().optional(),
  dueAt: z.string().optional(),
});
export const batchReviewTeacherRecommendationSchema = reviewTeacherRecommendationSchema.extend({
  recommendationIds: z.array(positiveId).min(1).max(60),
});
