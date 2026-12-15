import { api } from "../../../api/client";
import { practiceCatalogSchema } from "../../../schemas/practiceCatalog";
import { boundSource, catalogSource, lessonSource, rememberSource, skillSource, type LearningSource } from "./learningSource";
import { parseVietnameseNumber } from "../domain/vietnameseNumbers";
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
  PracticeCatalogItem,
  PracticeProgress,
  PracticeRun,
  PracticeSummary,
  Subject,
  Topic,
  TopicOutline,
} from "../../../types/learning";

function bindExercises(exercises: Exercise[], source: LearningSource): Exercise[] {
  for (const exercise of exercises) rememberSource("exercise", exercise.id, source);
  return exercises;
}

function validAnswer(answer: ExerciseAnswer): ExerciseAnswer {
  if (answer.type === "SPEAK_NUMBER" && (!answer.transcript.trim() || parseVietnameseNumber(answer.transcript) === null))
    throw new Error("Mình chưa nghe được số. Em hãy thử lại nhé.");
  if (answer.type === "WRITE_NUMBER" && !/^\d{1,3}$/.test(answer.recognizedValue))
    throw new Error("Mình chưa nhận diện được số. Em hãy thử lại nhé.");
  return answer;
}

async function mergeDevelopmentCatalog<T extends { id: string }>(path: string): Promise<T[]> {
  if (import.meta.env.VITE_API_MODE !== "real" || !import.meta.env.DEV) return api<T[]>(path, { source: catalogSource() });
  const [real, mock] = await Promise.all([
    api<T[]>(path, { source: "real" }),
    api<T[]>(`${path}${path.includes("?") ? "&" : "?"}mockCatalog=1`, { source: "mock" }),
  ]);
  const fromReal = new Map(real.map((entry) => [entry.id, entry]));
  return [...mock.map((entry) => fromReal.get(entry.id) ?? entry),
    ...real.filter((entry) => !mock.some((item) => item.id === entry.id))];
}

export const learningApi = {
  getGrades: () => api<Grade[]>("/curriculum/grades", { source: catalogSource() }),
  getSubjects: (gradeId: string) =>
    api<Subject[]>(`/curriculum/grades/${gradeId}/subjects`, { source: catalogSource() }),
  getTopics: (subjectId: string) =>
    mergeDevelopmentCatalog<Topic>(`/curriculum/subjects/${subjectId}/topics`),
  getSubjectOutline: (subjectId: string) =>
    mergeDevelopmentCatalog<TopicOutline>(`/curriculum/subjects/${subjectId}/outline`).then(async (topics) => {
      if (import.meta.env.VITE_API_MODE !== "real" || !import.meta.env.DEV) return topics;
      const mock = await api<TopicOutline[]>(`/curriculum/subjects/${subjectId}/outline?mockCatalog=1`, { source: "mock" });
      return topics.map((topic) => ({ ...topic, lessons: [...topic.lessons,
        ...(mock.find((item) => item.id === topic.id)?.lessons.filter((lesson) => !topic.lessons.some((realLesson) => realLesson.id === lesson.id)) ?? [])] }));
    }),
  getPracticeCatalog: async (subjectId: string): Promise<PracticeCatalogItem[]> => {
    if (import.meta.env.VITE_API_MODE === "real" || import.meta.env.PROD) {
      return practiceCatalogSchema.parse(
        await api<unknown>(`/curriculum/subjects/${subjectId}/practice-catalog`, {
          source: "real",
        }),
      );
    }
    const topics = await learningApi.getSubjectOutline(subjectId);
    return topics.flatMap((topic) =>
      topic.lessons.map((lesson) => ({
        lessonId: lesson.id,
        lessonCode: lesson.code,
        lessonTitle: lesson.title,
        topicId: topic.id,
        topicName: topic.name,
        skillCode: lesson.skills[0]?.skill.code ?? "",
        skillName: lesson.skills[0]?.skill.name ?? lesson.title,
        minutes: lesson.minutes,
        exerciseCount: 5,
        completedCount: 0,
        masteryLevel: "NOT_STARTED" as const,
        status: "NOT_STARTED" as const,
      })),
    );
  },
  getLessons: (topicId: string) =>
    mergeDevelopmentCatalog<Lesson>(`/curriculum/topics/${topicId}/lessons`),
  getLesson: (lessonId: string) =>
    api<Lesson>(`/curriculum/lessons/${lessonId}`, { source: lessonSource(lessonId) }),
  getMaterial: (lessonId: string) =>
    api<LearningMaterial>(`/learning/lessons/${lessonId}/material`, { source: lessonSource(lessonId) }),
  getPracticeExercises: (lessonId: string) =>
    api<Exercise[]>(`/learning/lessons/${lessonId}/exercises`, { source: lessonSource(lessonId) }).then((items) => bindExercises(items, lessonSource(lessonId))),
  getAssessment: (lessonId: string) =>
    api<Assessment>(`/learning/lessons/${lessonId}/assessment`, { source: lessonSource(lessonId) }).then((assessment) => { const source = lessonSource(lessonId); rememberSource("assessment", assessment.id, source); bindExercises(assessment.exercises, source); return assessment; }),
  openPracticeExercise: (exerciseId: string, lessonId: string) =>
    api<{ progress?: PracticeProgress; run?: PracticeRun }>(
      `/learning/practice/exercises/${exerciseId}/runs?lessonId=${encodeURIComponent(lessonId)}`,
      {
        method: "POST", source: lessonSource(lessonId),
      },
    ).then((response) => { if (response.run) rememberSource("practice-run", response.run.id, lessonSource(lessonId)); return response; }),
  restartPracticeRun: (exerciseId: string, lessonId: string) =>
    api<PracticeRun>(
      `/learning/practice/exercises/${exerciseId}/runs/restart?lessonId=${encodeURIComponent(lessonId)}`,
      {
        method: "POST", source: lessonSource(lessonId),
      },
    ).then((run) => { rememberSource("practice-run", run.id, lessonSource(lessonId)); return run; }),
  submitPracticeRun: (runId: string, answer: ExerciseAnswer) =>
    api<GradeResult>(`/learning/practice/runs/${runId}/submit`, {
      method: "POST", source: boundSource("practice-run", runId),
      body: validAnswer(answer),
    }),
  getPracticeProgress: (exerciseId: string) =>
    api<PracticeProgress>(
      `/learning/practice/exercises/${exerciseId}/progress`, { source: boundSource("exercise", exerciseId) },
    ),
  getPracticeSummary: (lessonId: string) =>
    api<PracticeSummary>(`/learning/lessons/${lessonId}/practice-summary`, { source: lessonSource(lessonId) }),
  getCompletedPractice: (lessonId: string) =>
    api<{ exerciseIds: string[] }>(`/learning/lessons/${lessonId}/completed-practice`, { source: lessonSource(lessonId) }),
  getLatestAssessmentResult: (lessonId: string) =>
    api<AssessmentResult>(`/learning/lessons/${lessonId}/latest-assessment-result`, { source: lessonSource(lessonId) }),
  getPracticeHints: (runId: string) =>
    api<Hint[]>(`/learning/practice/runs/${runId}/hints`, { source: boundSource("practice-run", runId) }),
  getNextPracticeHint: (runId: string) =>
    api<Hint>(`/learning/practice/runs/${runId}/hints/next`, {
      method: "POST", source: boundSource("practice-run", runId),
    }),
  getExerciseChatContext: (exerciseId: string, chatSessionId?: string) =>
    api<ExerciseChatContext>(
      `/learning/practice/exercises/${exerciseId}/chat-context${
        chatSessionId
          ? `?chatSessionId=${encodeURIComponent(chatSessionId)}`
          : ""
      }`, { source: boundSource("exercise", exerciseId) },
    ),
  startAssessmentSession: (assessmentId: string) =>
    api<AssessmentSessionStart>(
      `/learning/assessments/${assessmentId}/sessions`,
      {
        method: "POST", source: boundSource("assessment", assessmentId),
      },
    ).then((session) => { const source = boundSource("assessment", assessmentId); rememberSource("session", session.id, source); bindExercises(session.exercises, source); return session; }),
  startAssessmentAttempt: (sessionId: string, exerciseId: string) =>
    api<Pick<Attempt, "id" | "exerciseId" | "status" | "answer">>(
      `/learning/assessment-sessions/${sessionId}/exercises/${exerciseId}/attempts`,
      {
        method: "POST", source: boundSource("session", sessionId),
      },
    ).then((attempt) => { rememberSource("assessment-attempt", attempt.id, boundSource("session", sessionId)); return attempt; }),
  completeAssessmentSession: (sessionId: string) =>
    api<AssessmentResult>(
      `/learning/assessment-sessions/${sessionId}/complete`,
      {
        method: "POST", source: boundSource("session", sessionId),
      },
    ),
  submitAssessmentAttempt: (attemptId: string, answer: ExerciseAnswer) =>
    api<{ saved: true }>(`/learning/assessment-attempts/${attemptId}/submit`, {
      method: "POST", source: boundSource("assessment-attempt", attemptId),
      body: validAnswer(answer),
    }),
  getMastery: (skillId: string) =>
    api<Mastery>(`/learning/skills/${skillId}/mastery`, { source: skillSource(skillId) }),
};
