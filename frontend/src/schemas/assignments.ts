import { z } from "zod";

const positiveId = z.number().int().positive();
const nullableText = z.string().nullable();

export const studentAssignmentSchema = z.object({
  id: positiveId,
  title: z.string(),
  kind: z.enum(["PRACTICE", "ASSESSMENT"]),
  classroomName: z.string(),
  availableFrom: nullableText,
  dueAt: nullableText,
  status: z.enum(["ASSIGNED", "IN_PROGRESS", "COMPLETED"]),
  completedAt: nullableText,
  publicContentIds: z.array(z.string()),
  review: z.boolean().optional(),
});

export const studentAssignmentExerciseItemSchema = z.object({
  exerciseId: z.string().min(1),
  lessonId: nullableText,
  lessonTitle: nullableText,
  skillCode: nullableText,
  skillName: nullableText,
  completed: z.boolean(),
  latestCorrect: z.boolean().nullable(),
  activeRunId: nullableText,
  exercise: z.record(z.string(), z.unknown()),
});
