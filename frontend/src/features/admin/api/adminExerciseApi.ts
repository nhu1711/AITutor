import { z } from "zod";
import {
  adminExerciseReferencesSchema,
  adminExerciseSchema,
  adminExerciseValidationResultSchema,
} from "../../../schemas/admin";
import type {
  AdminExercise,
  AdminExerciseReferences,
  AdminExerciseValidationResult,
  AuthorableExerciseType,
  ExerciseDifficulty,
  ExerciseHintType,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export type AdminExerciseHintInput = {
  level: number;
  hintType?: ExerciseHintType;
  text: string;
};

export const adminExerciseApi = {
  async list(): Promise<AdminExercise[]> {
    const raw = await adminRequest<unknown>("/admin/exercises");
    return z.array(adminExerciseSchema).parse(raw);
  },

  async references(): Promise<AdminExerciseReferences> {
    const raw = await adminRequest<unknown>("/admin/exercises/references");
    return adminExerciseReferencesSchema.parse(raw);
  },

  async create(body: {
    code: string;
    title: string;
    interactionType: AuthorableExerciseType;
    difficulty: ExerciseDifficulty;
    instructionAudioText?: string;
    questionData: Record<string, unknown>;
    answerKey: Record<string, unknown>;
    hints?: AdminExerciseHintInput[];
    skillIds?: number[];
    lessonIds?: number[];
  }): Promise<AdminExercise> {
    const raw = await adminRequest<unknown>("/admin/exercises", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminExerciseSchema.parse(raw);
  },

  async updateDraft(
    id: number,
    body: {
      title: string;
      difficulty: ExerciseDifficulty;
      instructionAudioText?: string;
      questionData?: Record<string, unknown>;
      answerKey?: Record<string, unknown>;
      hints?: AdminExerciseHintInput[];
      skillIds?: number[];
      lessonIds?: number[];
    },
  ): Promise<AdminExercise> {
    const raw = await adminRequest<unknown>(`/admin/exercises/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminExerciseSchema.parse(raw);
  },

  async createDraftVersion(
    id: number,
    body: {
      questionData: Record<string, unknown>;
      answerKey: Record<string, unknown>;
      hints?: AdminExerciseHintInput[];
    },
  ): Promise<AdminExercise> {
    const raw = await adminRequest<unknown>(`/admin/exercises/${id}/versions`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminExerciseSchema.parse(raw);
  },

  async validateVersion(
    id: number,
    versionId: number,
  ): Promise<AdminExerciseValidationResult> {
    const raw = await adminRequest<unknown>(
      `/admin/exercises/${id}/versions/${versionId}/validate`,
      { method: "POST" },
    );
    return adminExerciseValidationResultSchema.parse(raw);
  },

  async cloneToDraft(
    id: number,
    body: { newCode: string; newTitle?: string },
  ): Promise<AdminExercise> {
    const raw = await adminRequest<unknown>(`/admin/exercises/${id}/clone`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminExerciseSchema.parse(raw);
  },

  async archive(id: number): Promise<AdminExercise> {
    const raw = await adminRequest<unknown>(`/admin/exercises/${id}/archive`, {
      method: "PATCH",
    });
    return adminExerciseSchema.parse(raw);
  },
};
