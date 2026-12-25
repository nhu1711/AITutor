import { api } from "../../../api/client";
import {
  aiTutorInteractResponseSchema,
  aiTutorStateSchema,
} from "../../../schemas/aiTutor";
import type {
  AiTutorInteractResponse,
  AiTutorRequestType,
  AiTutorState,
} from "../../../types/aiTutor";

export const aiTutorApi = {
  async getState(runId: string): Promise<AiTutorState> {
    const raw = await api<unknown>(`/learning/practice/runs/${runId}/ai-tutor`, {
      source: "real",
    });
    return aiTutorStateSchema.parse(raw);
  },

  async interact(
    runId: string,
    body: { requestType: AiTutorRequestType; studentMessage?: string },
  ): Promise<AiTutorInteractResponse> {
    const raw = await api<unknown>(`/learning/practice/runs/${runId}/ai-tutor/interact`, {
      source: "real",
      method: "POST",
      body,
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(120000) : undefined,
    });
    return aiTutorInteractResponseSchema.parse(raw);
  },

  async endSession(runId: string): Promise<AiTutorState> {
    const raw = await api<unknown>(`/learning/practice/runs/${runId}/ai-tutor/end`, {
      source: "real",
      method: "POST",
    });
    return aiTutorStateSchema.parse(raw);
  },
};
