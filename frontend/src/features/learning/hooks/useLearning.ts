import { useQuery } from "@tanstack/react-query";
import { learningApi } from "../api/learningApi";

export const useGrades = () =>
  useQuery({
    queryKey: ["learning", "grades"],
    queryFn: learningApi.getGrades,
  });

export const useSubjects = (gradeId: string) =>
  useQuery({
    queryKey: ["learning", "subjects", gradeId],
    queryFn: () => learningApi.getSubjects(gradeId),
    enabled: Boolean(gradeId),
  });

export const useTopics = (subjectId: string) =>
  useQuery({
    queryKey: ["learning", "topics", subjectId],
    queryFn: () => learningApi.getTopics(subjectId),
    enabled: Boolean(subjectId),
  });

export const useSubjectOutline = (subjectId: string) =>
  useQuery({
    queryKey: ["learning", "subject-outline", subjectId],
    queryFn: () => learningApi.getSubjectOutline(subjectId),
    enabled: Boolean(subjectId),
  });

export const useLessons = (topicId: string) =>
  useQuery({
    queryKey: ["learning", "lessons", topicId],
    queryFn: () => learningApi.getLessons(topicId),
    enabled: Boolean(topicId),
  });

export const useLesson = (lessonId: string) =>
  useQuery({
    queryKey: ["learning", "lesson", lessonId],
    queryFn: () => learningApi.getLesson(lessonId),
    enabled: Boolean(lessonId),
  });

export const useMaterial = (lessonId: string) =>
  useQuery({
    queryKey: ["learning", "material", lessonId],
    queryFn: () => learningApi.getMaterial(lessonId),
    enabled: Boolean(lessonId),
  });

export const usePracticeExercises = (lessonId: string) =>
  useQuery({
    queryKey: ["learning", "practice", lessonId],
    queryFn: () => learningApi.getPracticeExercises(lessonId),
    enabled: Boolean(lessonId),
  });

export const useAssessment = (lessonId: string) =>
  useQuery({
    queryKey: ["learning", "assessment", lessonId],
    queryFn: () => learningApi.getAssessment(lessonId),
    enabled: Boolean(lessonId),
  });

export const useMastery = (skillId: string) =>
  useQuery({
    queryKey: ["learning", "mastery", skillId],
    queryFn: () => learningApi.getMastery(skillId),
    enabled: Boolean(skillId),
  });

export const useLatestAssessmentResult = (lessonId: string) =>
  useQuery({
    queryKey: ["learning", "latest-assessment-result", lessonId],
    queryFn: () => learningApi.getLatestAssessmentResult(lessonId),
    enabled: import.meta.env.VITE_API_MODE === "real" && lessonId === "lesson-num-count",
    retry: false,
  });
