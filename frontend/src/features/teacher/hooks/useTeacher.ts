import { useQuery } from "@tanstack/react-query";
import { teacherApi } from "../api/teacherApi";

export function useTeacherData(classId: number | null, enabled = true) {
  const grades = useQuery({ queryKey: ["teacher", "grades"], queryFn: teacherApi.grades, enabled });
  const classes = useQuery({ queryKey: ["teacher", "classes"], queryFn: teacherApi.classes, enabled });
  const students = useQuery({ queryKey: ["teacher", classId, "students"], queryFn: () => teacherApi.students(classId ?? 0), enabled: enabled && classId !== null });
  const content = useQuery({ queryKey: ["teacher", classId, "content"], queryFn: () => teacherApi.content(classId ?? 0), enabled: enabled && classId !== null });
  const curriculum = useQuery({ queryKey: ["teacher", classId, "curriculum"], queryFn: () => teacherApi.curriculum(classId ?? 0), enabled: enabled && classId !== null });
  const assignments = useQuery({ queryKey: ["teacher", classId, "assignments"], queryFn: () => teacherApi.assignments(classId ?? 0), enabled: enabled && classId !== null });
  return { grades, classes, students, content, curriculum, assignments };
}
