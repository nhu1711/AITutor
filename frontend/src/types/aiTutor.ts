import type { infer as Infer } from "zod";
import type {
  aiTutorInteractResponseSchema,
  aiTutorMessageSchema,
  aiTutorStateSchema,
} from "../schemas/aiTutor";

export type AiTutorMessage = Infer<typeof aiTutorMessageSchema>;
export type AiTutorState = Infer<typeof aiTutorStateSchema>;
export type AiTutorInteractResponse = Infer<typeof aiTutorInteractResponseSchema>;
export type AiTutorRequestType = "HINT_REQUEST" | "STUDENT_REPLY" | "NEXT_STEP";
