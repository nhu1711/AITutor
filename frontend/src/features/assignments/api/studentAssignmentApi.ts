import { z } from "zod";
import { api } from "../../../api/client";
import { rememberSource } from "../../learning/api/learningSource";
import {
  studentAssignmentExerciseItemSchema,
  studentAssignmentSchema,
} from "../../../schemas/assignments";
import type {
  OpenAssignedPracticeResponse,
  StudentAssignment,
  StudentAssignmentExerciseItem,
} from "../../../types/assignments";
import type { AssessmentSessionStart, Exercise } from "../../../types/learning";

const root = "/learning/assignments";

export const studentAssignmentApi = {
  list: async (): Promise<StudentAssignment[]> =>
    z.array(studentAssignmentSchema).parse(
      await api<unknown>(root, { source: "real" }),
    ),

  detail: async (assignmentId: number): Promise<StudentAssignment> =>
    studentAssignmentSchema.parse(
      await api<unknown>(`${root}/${assignmentId}`, { source: "real" }),
    ),

  practiceExercises: async (
    assignmentId: number,
  ): Promise<StudentAssignmentExerciseItem[]> => {
    const raw = z
      .array(studentAssignmentExerciseItemSchema)
      .parse(await api<unknown>(`${root}/${assignmentId}/exercises`, { source: "real" }));
    return raw.map((item) => {
      rememberSource("exercise", item.exerciseId, "real");
      if (item.activeRunId) {
        rememberSource("practice-run", item.activeRunId, "real");
      }
      return {
        ...item,
        exercise: item.exercise as unknown as Exercise,
      };
    });
  },

  openPractice: async (
    assignmentId: number,
    exerciseId: string,
  ): Promise<OpenAssignedPracticeResponse> => {
    const response = await api<OpenAssignedPracticeResponse>(
      `${root}/${assignmentId}/practice/exercises/${encodeURIComponent(exerciseId)}/runs`,
      { method: "POST", source: "real" },
    );
    if (response.run?.id) {
      rememberSource("practice-run", response.run.id, "real");
    }
    rememberSource("exercise", exerciseId, "real");
    return response;
  },

  startAssessment: async (
    assignmentId: number,
  ): Promise<AssessmentSessionStart> => {
    const session = await api<AssessmentSessionStart>(
      `${root}/${assignmentId}/assessment/sessions`,
      { method: "POST", source: "real" },
    );
    rememberSource("session", session.id, "real");
    for (const exercise of session.exercises) {
      rememberSource("exercise", exercise.id, "real");
    }
    return session;
  },
};
