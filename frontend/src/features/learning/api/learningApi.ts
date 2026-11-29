import { api } from "../../../api/client";
import type {
  Assessment,
  AssessmentResult,
  AssessmentSessionStart,
  Attempt,
  Exercise,
  ExerciseAnswer,
  ExerciseChatContext,
  Grade,
  GradeResult,
  Hint,
  LearningMaterial,
  Lesson,
  Mastery,
  PracticeProgress,
  PracticeRun,
  PracticeSummary,
  Subject,
  Topic,
  TopicOutline,
} from "../../../types/learning";

async function catalogWithMockFallback<T extends { id: string }>(path: string): Promise<T[]> {
  if (import.meta.env.VITE_API_MODE !== "real" || !import.meta.env.DEV) return api<T[]>(path);
  const [real, mock] = await Promise.all([
    api<T[]>(path),
    api<T[]>(`${path}${path.includes("?") ? "&" : "?"}mockCatalog=1`),
  ]);
  const fromReal = new Map(real.map((entry) => [entry.id, entry]));
  return [...mock.map((entry) => fromReal.get(entry.id) ?? entry),
    ...real.filter((entry) => !mock.some((item) => item.id === entry.id))];
}

export const learningApi = {
  getGrades: () => api<Grade[]>("/curriculum/grades"),
  getSubjects: (gradeId: string) =>
    api<Subject[]>(`/curriculum/grades/${gradeId}/subjects`),
  getTopics: (subjectId: string) =>
    catalogWithMockFallback<Topic>(`/curriculum/subjects/${subjectId}/topics`),
  getSubjectOutline: (subjectId: string) =>
    catalogWithMockFallback<TopicOutline>(`/curriculum/subjects/${subjectId}/outline`).then(async (topics) => {
      if (import.meta.env.VITE_API_MODE !== "real" || !import.meta.env.DEV) return topics;
      const mock = await api<TopicOutline[]>(`/curriculum/subjects/${subjectId}/outline?mockCatalog=1`);
      return topics.map((topic) => topic.id === "topic-num10"
        ? { ...topic, lessons: [...topic.lessons, ...(mock.find((item) => item.id === topic.id)?.lessons.filter((lesson) => lesson.id !== "lesson-num-count") ?? [])] }
        : topic);
    }),
  getLessons: (topicId: string) =>
    catalogWithMockFallback<Lesson>(`/curriculum/topics/${topicId}/lessons`),
  getLesson: (lessonId: string) =>
    api<Lesson>(`/curriculum/lessons/${lessonId}`),
  getMaterial: (lessonId: string) =>
    api<LearningMaterial>(`/learning/lessons/${lessonId}/material`),
  getPracticeExercises: (lessonId: string) =>
    api<Exercise[]>(`/learning/lessons/${lessonId}/exercises`),
  getAssessment: (lessonId: string) =>
    api<Assessment>(`/learning/lessons/${lessonId}/assessment`),
  openPracticeExercise: (exerciseId: string, lessonId: string) =>
    api<{ progress?: PracticeProgress; run?: PracticeRun }>(
      `/learning/practice/exercises/${exerciseId}/runs?lessonId=${encodeURIComponent(lessonId)}`,
      {
        method: "POST",
      },
    ),
  restartPracticeRun: (exerciseId: string, lessonId: string) =>
    api<PracticeRun>(
      `/learning/practice/exercises/${exerciseId}/runs/restart?lessonId=${encodeURIComponent(lessonId)}`,
      {
        method: "POST",
      },
    ),
  submitPracticeRun: (runId: string, answer: ExerciseAnswer) =>
    api<GradeResult>(`/learning/practice/runs/${runId}/submit`, {
      method: "POST",
      body: answer,
    }),
  getPracticeProgress: (exerciseId: string) =>
    api<PracticeProgress>(
      `/learning/practice/exercises/${exerciseId}/progress`,
    ),
  getPracticeSummary: (lessonId: string) =>
    api<PracticeSummary>(`/learning/lessons/${lessonId}/practice-summary`),
  getLatestAssessmentResult: (lessonId: string) =>
    api<AssessmentResult>(`/learning/lessons/${lessonId}/latest-assessment-result`),
  getPracticeHints: (runId: string) =>
    api<Hint[]>(`/learning/practice/runs/${runId}/hints`),
  getNextPracticeHint: (runId: string) =>
    api<Hint>(`/learning/practice/runs/${runId}/hints/next`, {
      method: "POST",
    }),
  getExerciseChatContext: (exerciseId: string, chatSessionId?: string) =>
    api<ExerciseChatContext>(
      `/learning/practice/exercises/${exerciseId}/chat-context${
        chatSessionId
          ? `?chatSessionId=${encodeURIComponent(chatSessionId)}`
          : ""
      }`,
    ),
  startAssessmentSession: (assessmentId: string) =>
    api<AssessmentSessionStart>(
      `/learning/assessments/${assessmentId}/sessions`,
      {
        method: "POST",
      },
    ),
  startAssessmentAttempt: (sessionId: string, exerciseId: string) =>
    api<Pick<Attempt, "id" | "exerciseId" | "status" | "answer">>(
      `/learning/assessment-sessions/${sessionId}/exercises/${exerciseId}/attempts`,
      {
        method: "POST",
      },
    ),
  completeAssessmentSession: (sessionId: string) =>
    api<AssessmentResult>(
      `/learning/assessment-sessions/${sessionId}/complete`,
      {
        method: "POST",
      },
    ),
  submitAssessmentAttempt: (attemptId: string, answer: ExerciseAnswer) =>
    api<{ saved: true }>(`/learning/assessment-attempts/${attemptId}/submit`, {
      method: "POST",
      body: answer,
    }),
  getMastery: (skillId: string) =>
    api<Mastery>(`/learning/skills/${skillId}/mastery`),
};
