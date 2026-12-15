import { z } from "zod";

const nullableText = z.string().nullable();

export const aiTutorMessageSchema = z.object({
  id: z.number().int(),
  turnNumber: z.number().int().nonnegative(),
  role: z.enum(["STUDENT", "AI_TUTOR", "SYSTEM"]),
  requestType: nullableText,
  responseType: nullableText,
  supportLevel: z.number().int().nullable(),
  message: z.string(),
  outcome: nullableText,
  createdAt: nullableText,
});

export const aiTutorStateSchema = z.object({
  available: z.boolean(),
  enabled: z.boolean(),
  emergencyDisabled: z.boolean(),
  unavailableReason: nullableText,
  skillCode: nullableText,
  maxSupportLevel: z.number().int(),
  currentSupportLevel: z.number().int(),
  maxTurns: z.number().int(),
  usedTurns: z.number().int(),
  sessionStatus: z.string(),
  quickReplies: z.array(z.string()),
  messages: z.array(aiTutorMessageSchema),
});

export const aiVisualAidSchema = z.object({
  kind: z.enum([
    "COUNTING_OBJECTS",
    "COMPARE_GROUPS",
    "NUMBER_SEQUENCE_EXAMPLE",
    "ADD_SUB_GROUPS",
    "TENS_UNITS",
  ]),
  item: z.string().nullable().optional(),
  count: z.number().int().nullable().optional(),
  leftCount: z.number().int().nullable().optional(),
  rightCount: z.number().int().nullable().optional(),
  operation: z.enum(["ADD", "SUB"]).nullable().optional(),
  tens: z.number().int().nullable().optional(),
  ones: z.number().int().nullable().optional(),
  start: z.number().int().nullable().optional(),
  end: z.number().int().nullable().optional(),
  highlight: z.number().int().nullable().optional(),
  sequence: z.array(z.number().int().nullable()).nullable().optional(),
  caption: z.string().nullable().optional(),
});

export const aiTutorInteractResponseSchema = z.object({
  outcome: z.string(),
  responseType: nullableText,
  supportLevel: z.number().int().nullable(),
  message: z.string(),
  requiresStudentResponse: z.boolean(),
  quickReplies: z.array(z.string()),
  usedTurns: z.number().int(),
  maxTurns: z.number().int(),
  sessionStatus: z.string(),
  interaction: aiTutorMessageSchema.nullable(),
  visualAid: aiVisualAidSchema.nullable().optional(),
});
