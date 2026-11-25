import { useQuery } from "@tanstack/react-query";
import {
  getLesson,
  getLessons,
  getSubjects,
  getTopics,
} from "../api/catalogApi";
export const useSubjects = () =>
  useQuery({ queryKey: ["subjects"], queryFn: getSubjects });
export const useTopics = (id: string) =>
  useQuery({
    queryKey: ["topics", id],
    queryFn: () => getTopics(id),
    enabled: Boolean(id),
  });
export const useLessons = (id: string) =>
  useQuery({
    queryKey: ["lessons", id],
    queryFn: () => getLessons(id),
    enabled: Boolean(id),
  });
export const useLesson = (id: string) =>
  useQuery({
    queryKey: ["lesson", id],
    queryFn: () => getLesson(id),
    enabled: Boolean(id),
  });
