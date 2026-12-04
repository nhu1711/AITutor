import { useQuery } from "@tanstack/react-query";
import { studentAssignmentApi } from "../api/studentAssignmentApi";

export function useStudentAssignments() {
  return useQuery({
    queryKey: ["student-assignments", "list"],
    queryFn: studentAssignmentApi.list,
  });
}

export function useStudentAssignment(assignmentId: number) {
  return useQuery({
    queryKey: ["student-assignments", "detail", assignmentId],
    queryFn: () => studentAssignmentApi.detail(assignmentId),
    enabled: Number.isInteger(assignmentId) && assignmentId > 0,
  });
}

export function useAssignedPracticeExercises(
  assignmentId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: ["student-assignments", "exercises", assignmentId],
    queryFn: () => studentAssignmentApi.practiceExercises(assignmentId),
    enabled: enabled && Number.isInteger(assignmentId) && assignmentId > 0,
  });
}
