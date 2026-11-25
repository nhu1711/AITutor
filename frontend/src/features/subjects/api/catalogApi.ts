import { api } from "../../../api/client";
import type { Lesson, Subject, Topic } from "../../../types/catalog";
export const getSubjects = () => api<Subject[]>("/catalog/subjects");
export const getTopics = (subjectId: string) =>
  api<Topic[]>(`/catalog/subjects/${subjectId}/topics`);
export const getLessons = (topicId: string) =>
  api<Lesson[]>(`/catalog/topics/${topicId}/lessons`);
export const getLesson = (lessonId: string) =>
  api<Lesson>(`/catalog/lessons/${lessonId}`);
