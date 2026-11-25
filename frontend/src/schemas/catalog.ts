import { z } from "zod";
export const subjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  grade: z.string(),
  description: z.string(),
  available: z.boolean(),
});
export const topicSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  name: z.string(),
  description: z.string(),
});
export const lessonSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  title: z.string(),
  summary: z.string(),
  skill: z.string(),
  minutes: z.number(),
});
