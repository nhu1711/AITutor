import { api } from "../../api/client";

export type Activity = { kind: "PRACTICE" | "ASSESSMENT"; id: number; lessonTitle: string | null; title: string; completedAt: string; correct: boolean | null; correctCount: number | null; totalCount: number | null };
export type Page<T> = { items: T[]; hasMore: boolean };
export type PracticeDetail = { title: string; instruction: string | null; answerText: string; correct: boolean | null; hintCount: number; completedAt: string };
export type AssessmentDetail = { title: string; lessonTitle: string; skillName: string; completedAt: string; correctCount: number | null; totalCount: number | null; recordedMastery: string | null; snapshotAvailable: boolean };
export type Skill = { topicCode: string; topicName: string; lessonCode: string; lessonTitle: string; skillCode: string; skillName: string; recordedMastery: string | null; lastAssessedAt: string | null; practiceCount: number; inProgress: boolean; latestCorrect: number | null; latestTotal: number | null; latestCompletedAt: string | null; snapshotAvailable: boolean; hasSnapshotHistory: boolean };
export type HistoryItem = { completedAt: string; correctCount: number | null; totalCount: number | null; recordedMastery: string | null; snapshotAvailable: boolean };

export const studentProfileApi = {
  account: () => api<{ username: string; fullName: string | null; gradeName: string | null; classroom: string | null }>("/learning/profile/account", { source: "real" }),
  history: (type: string, page: number) => api<Page<Activity>>(`/learning/profile/history?type=${encodeURIComponent(type)}&page=${page}`, { source: "real" }),
  practice: (id: number) => api<PracticeDetail>(`/learning/profile/practice/${id}`, { source: "real" }),
  assessment: (id: number) => api<AssessmentDetail>(`/learning/profile/assessment/${id}`, { source: "real" }),
  skills: () => api<Skill[]>("/learning/profile/skills", { source: "real" }),
  skillHistory: (code: string, page: number) => api<Page<HistoryItem>>(`/learning/profile/skills/${encodeURIComponent(code)}/history?page=${page}`, { source: "real" }),
};
