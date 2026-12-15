import { z } from "zod";

export const practiceCatalogItemSchema = z.object({
  lessonId: z.string(),
  lessonCode: z.string(),
  lessonTitle: z.string(),
  topicId: z.string(),
  topicName: z.string(),
  skillCode: z.string(),
  skillName: z.string(),
  minutes: z.number().int().nonnegative(),
  exerciseCount: z.number().int().nonnegative(),
  completedCount: z.number().int().nonnegative(),
  masteryLevel: z.enum(["NOT_STARTED", "DEVELOPING", "NEARLY_MASTERED", "MASTERED"]),
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]),
});

export const practiceCatalogSchema = z.array(practiceCatalogItemSchema);
