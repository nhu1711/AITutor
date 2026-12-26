import { api } from "../../api/client";

export type Activity = {
  kind: "PRACTICE" | "ASSESSMENT";
  id: number;
  gradeNumber?: number | null;
  gradeName?: string | null;
  subjectCode?: string | null;
  subjectName?: string | null;
  topicCode?: string | null;
  topicName?: string | null;
  lessonCode?: string | null;
  lessonTitle: string | null;
  skillCode?: string | null;
  title: string;
  completedAt: string;
  correct: boolean | null;
  correctCount: number | null;
  totalCount: number | null;
  attemptCount?: number | null;
  correctAttemptCount?: number | null;
};

export type HistoryFilters = {
  grade?: number | null;
  subject?: string;
  topic?: string;
  skill?: string;
};

export type Page<T> = { items: T[]; hasMore: boolean };

export type PracticeAttemptItem = {
  id: number;
  attemptNumber: number;
  answerText: string;
  correct: boolean | null;
  hintCount: number;
  completedAt: string;
  /** The child's own answer, to draw the question again (no answer key). */
  answer?: unknown;
};

export type PracticeDetail = {
  gradeName?: string | null;
  subjectName?: string | null;
  topicName?: string | null;
  lessonTitle?: string | null;
  title: string;
  instruction: string | null;
  answerText: string;
  correct: boolean | null;
  hintCount: number;
  completedAt: string;
  attemptCount?: number;
  correctAttemptCount?: number;
  attempts?: PracticeAttemptItem[];
  /** The public content the child saw and their latest answer (no answer key). */
  question?: unknown;
  answer?: unknown;
};

export type AssessmentDetail = {
  gradeName?: string | null;
  subjectName?: string | null;
  topicName?: string | null;
  title: string;
  lessonTitle: string;
  skillName: string;
  completedAt: string;
  correctCount: number | null;
  totalCount: number | null;
  recordedMastery: string | null;
  snapshotAvailable: boolean;
  questions?: AssessmentQuestion[];
};

export type AssessmentQuestion = {
  title: string;
  answerText: string;
  correct: boolean | null;
  /** The public content the child saw and their own answer, to draw the question again (no answer key). */
  question?: unknown;
  answer?: unknown;
};

export type Skill = {
  gradeNumber?: number | null;
  gradeName?: string | null;
  subjectCode?: string | null;
  subjectName?: string | null;
  topicCode: string;
  topicName: string;
  lessonCode: string;
  lessonTitle: string;
  skillCode: string;
  skillName: string;
  recordedMastery: string | null;
  lastAssessedAt: string | null;
  practiceCount: number;
  inProgress: boolean;
  latestCorrect: number | null;
  latestTotal: number | null;
  latestCompletedAt: string | null;
  snapshotAvailable: boolean;
  hasSnapshotHistory: boolean;
};

export type HistoryItem = {
  completedAt: string;
  correctCount: number | null;
  totalCount: number | null;
  recordedMastery: string | null;
  snapshotAvailable: boolean;
};

export type StudentClassroom = {
  classroomName: string;
  teacherName: string | null;
};

export type StudentAccount = {
  username: string;
  fullName: string | null;
  gradeName: string | null;
  classroom: string | null;
  teacherName?: string | null;
  classrooms?: StudentClassroom[];
};

export const studentProfileApi = {
  account: () =>
    api<StudentAccount>("/learning/profile/account", { source: "real" }),
  history: (type: string, page: number, filters?: HistoryFilters) => {
    const params = new URLSearchParams({ type, page: String(page) });
    if (filters?.grade) params.set("grade", String(filters.grade));
    if (filters?.subject) params.set("subject", filters.subject);
    if (filters?.topic) params.set("topic", filters.topic);
    if (filters?.skill) params.set("skill", filters.skill);
    return api<Page<Activity>>(`/learning/profile/history?${params.toString()}`, {
      source: "real",
    });
  },
  practice: (id: number) =>
    api<PracticeDetail>(`/learning/profile/practice/${id}`, { source: "real" }),
  assessment: (id: number) =>
    api<AssessmentDetail>(`/learning/profile/assessment/${id}`, {
      source: "real",
    }),
  skills: () => api<Skill[]>("/learning/profile/skills", { source: "real" }),
  skillHistory: (code: string, page: number) =>
    api<Page<HistoryItem>>(
      `/learning/profile/skills/${encodeURIComponent(code)}/history?page=${page}`,
      { source: "real" },
    ),
};
