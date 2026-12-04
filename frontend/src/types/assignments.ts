import type { infer as Infer } from "zod";
import type { Exercise, PracticeProgress, PracticeRun } from "./learning";
import type { studentAssignmentSchema } from "../schemas/assignments";

export type StudentAssignment = Infer<typeof studentAssignmentSchema>;

export type StudentAssignmentExerciseItem = {
  exerciseId: string;
  lessonId: string | null;
  lessonTitle: string | null;
  skillCode: string | null;
  skillName: string | null;
  completed: boolean;
  latestCorrect: boolean | null;
  activeRunId: string | null;
  exercise: Exercise;
};

export type OpenAssignedPracticeResponse = {
  assignmentId: number;
  run: PracticeRun;
  progress?: PracticeProgress;
};

export type AssignmentAvailability =
  | "COMPLETED"
  | "UPCOMING"
  | "EXPIRED"
  | "IN_PROGRESS"
  | "ASSIGNED";
