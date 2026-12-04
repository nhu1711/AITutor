import { publicExercise } from "./publicExercise";
import { http, HttpResponse, passthrough } from "msw";
import {
  assessment,
  grades,
  lessons,
  materials,
  practiceExercises,
  recognitionPracticeExercises,
  recognitionAssessments,
  subjects,
  topics,
} from "../features/learning/data/mockLearningData";
import {
  getExerciseChatContext,
  getMastery,
  getNextPracticeHint,
  getPracticeHints,
  getPracticeProgress,
  getCompletedPractice,
  getPracticeSummary,
  openPracticeExercise,
  restartPracticeRun,
  startAssessmentAttempt,
  startAssessmentSession,
  saveAssessmentDraft,
  submitPracticeRun,
  completeAssessmentSession,
} from "./learningStore";
import type { ExerciseAnswer } from "../types/learning";
import { sequencingAssessment, sequencingPractice } from "../features/learning/data/numberSequencingData";
import { withinTwentyAssessments, withinTwentyPractice } from "../features/learning/data/withinTwentyData";
import { tensUnitsAssessments, tensUnitsPractice } from "../features/learning/data/tensUnitsData";
import { hundredAssessments, hundredPractice } from "../features/learning/data/numbersToHundred";
import { operationsAssessments, operationsPractice } from "../features/learning/data/operationsData";

const studentId = (request: Request) =>
  request.headers.get("x-mock-student-id") ?? "__not-a-student__";

function notFound(message = "Không tìm thấy nội dung.") {
  return HttpResponse.json({ message }, { status: 404 });
}

export const handlers = [
  // Real NUM-01 requests use the same API contract. Other skills keep their MSW handlers.
  http.all("*/api/v1/*", ({ request }) => {
    if (new URL(request.url).searchParams.has("realLearning")) return passthrough();
  }),
  // Teacher and Parent endpoints are session-authorized database APIs. MSW never
  // fabricates role permissions, student links, progress, or recommendation state.
  http.all("*/api/v1/teacher/*", () => passthrough()),
  http.all("*/api/v1/parent/*", () => passthrough()),
  http.all("*/api/v1/learning/assignments*", () => passthrough()),
  http.get("*/api/v1/curriculum/grades", () => HttpResponse.json(grades)),
  http.get("*/api/v1/curriculum/grades/:gradeId/subjects", ({ params }) =>
    HttpResponse.json(
      subjects.filter((subject) => subject.gradeId === params.gradeId),
    ),
  ),
  http.get("*/api/v1/curriculum/subjects/:subjectId/topics", ({ params }) =>
    HttpResponse.json(
      topics.filter((topic) => topic.subjectId === params.subjectId),
    ),
  ),
  http.get("*/api/v1/curriculum/subjects/:subjectId/outline", ({ params }) =>
    HttpResponse.json(
      topics
        .filter((topic) => topic.subjectId === params.subjectId)
        .map((topic) => ({
          ...topic,
          lessons: lessons.filter((lesson) => lesson.topicId === topic.id),
        })),
    ),
  ),
  http.get("*/api/v1/curriculum/topics/:topicId/lessons", ({ params }) =>
    HttpResponse.json(
      lessons.filter((lesson) => lesson.topicId === params.topicId),
    ),
  ),
  http.get("*/api/v1/curriculum/lessons/:lessonId", ({ params }) => {
    const lesson = lessons.find((item) => item.id === params.lessonId);
    return lesson ? HttpResponse.json(lesson) : notFound();
  }),
  http.get("*/api/v1/learning/lessons/:lessonId/material", ({ params }) => {
    const material = materials.find(
      (item) => item.lessonId === params.lessonId,
    );
    return material ? HttpResponse.json(material) : notFound();
  }),
  http.get("*/api/v1/learning/lessons/:lessonId/completed-practice", ({ params, request }) =>
    HttpResponse.json(getCompletedPractice(studentId(request), String(params.lessonId))),
  ),
  http.get("*/api/v1/learning/lessons/:lessonId/exercises", ({ params }) =>
    params.lessonId === "lesson-num-order"
      ? HttpResponse.json(sequencingPractice)
      : params.lessonId === "lesson-num-count"
      ? HttpResponse.json(practiceExercises)
      : params.lessonId === "lesson-num-read"
        ? HttpResponse.json(
            recognitionPracticeExercises.filter(
              (item) => item.type === "SPEAK_NUMBER",
            ),
          )
        : params.lessonId === "lesson-num-write"
          ? HttpResponse.json(
              recognitionPracticeExercises.filter(
                (item) => item.type === "WRITE_NUMBER",
              ),
            )
          : operationsAssessments.some((item) => item.lessonId === params.lessonId)
            ? HttpResponse.json(operationsPractice.filter((item) => item.skillId === `skill-ops-${String(params.lessonId).slice(-2)}`).map(publicExercise))
          : hundredAssessments.some((item) => item.lessonId === params.lessonId)
            ? HttpResponse.json(hundredPractice.filter((item) => item.skillId === `skill-num-${String(params.lessonId).slice(-2)}`).map(publicExercise))
          : tensUnitsAssessments.some((item) => item.lessonId === params.lessonId)
            ? HttpResponse.json(tensUnitsPractice.filter((item) => item.skillId === `skill-num-${String(params.lessonId).slice(-2)}`).map(publicExercise))
          : withinTwentyPractice.some((item) => item.id.startsWith(`num${String(params.lessonId).slice(-2)}-`))
            ? HttpResponse.json(withinTwentyPractice.filter((item) => item.skillId === `skill-num-${String(params.lessonId).slice(-2)}`).map(publicExercise))
          : notFound(),
  ),
  http.get("*/api/v1/learning/lessons/:lessonId/assessment", ({ params }) =>
    (() => {
      const match = [assessment, ...recognitionAssessments, sequencingAssessment, ...withinTwentyAssessments, ...tensUnitsAssessments, ...hundredAssessments, ...operationsAssessments].find(
        (item) => item.lessonId === params.lessonId,
      );
      return match ? HttpResponse.json({ ...match, exercises: match.exercises.map(publicExercise) }) : notFound();
    })(),
  ),
  http.post(
    "*/api/v1/learning/practice/exercises/:exerciseId/runs",
    ({ params, request }) => {
      const lessonId = new URL(request.url).searchParams.get("lessonId");
      if (!lessonId) {
        return HttpResponse.json(
          { message: "Thiếu bài học." },
          { status: 400 },
        );
      }
      return HttpResponse.json(
        openPracticeExercise(
          studentId(request),
          String(params.exerciseId),
          lessonId,
        ),
        { status: 201 },
      );
    },
  ),
  http.post(
    "*/api/v1/learning/practice/exercises/:exerciseId/runs/restart",
    ({ params, request }) => {
      const lessonId = new URL(request.url).searchParams.get("lessonId");
      if (!lessonId) {
        return HttpResponse.json(
          { message: "Thiếu bài học." },
          { status: 400 },
        );
      }
      return HttpResponse.json(
        restartPracticeRun(
          studentId(request),
          String(params.exerciseId),
          lessonId,
        ),
        { status: 201 },
      );
    },
  ),
  http.post(
    "*/api/v1/learning/practice/runs/:runId/submit",
    async ({ params, request }) => {
      const answer = (await request.json()) as ExerciseAnswer;
      if (!answer?.type) {
        return HttpResponse.json(
          { message: "Câu trả lời chưa hợp lệ." },
          { status: 400 },
        );
      }
      return HttpResponse.json(
        submitPracticeRun(studentId(request), String(params.runId), answer),
      );
    },
  ),
  http.get(
    "*/api/v1/learning/practice/exercises/:exerciseId/progress",
    ({ params, request }) => {
      const progress = getPracticeProgress(
        studentId(request),
        String(params.exerciseId),
      );
      return progress
        ? HttpResponse.json(progress)
        : notFound("Chưa có kết quả luyện tập.");
    },
  ),
  http.get(
    "*/api/v1/learning/lessons/:lessonId/practice-summary",
    ({ params, request }) =>
      HttpResponse.json(
        getPracticeSummary(studentId(request), String(params.lessonId)),
      ),
  ),
  http.post(
    "*/api/v1/learning/practice/runs/:runId/hints/next",
    ({ params, request }) => {
      const hint = getNextPracticeHint(
        studentId(request),
        String(params.runId),
      );
      return hint
        ? HttpResponse.json(hint)
        : HttpResponse.json(
            { message: "Em đã xem hết gợi ý rồi." },
            { status: 404 },
          );
    },
  ),
  http.get(
    "*/api/v1/learning/practice/runs/:runId/hints",
    ({ params, request }) =>
      HttpResponse.json(
        getPracticeHints(studentId(request), String(params.runId)),
      ),
  ),
  http.get(
    "*/api/v1/learning/practice/exercises/:exerciseId/chat-context",
    ({ params, request }) =>
      HttpResponse.json(
        getExerciseChatContext(
          studentId(request),
          String(params.exerciseId),
          new URL(request.url).searchParams.get("chatSessionId") ?? undefined,
        ),
      ),
  ),
  http.post(
    "*/api/v1/learning/assessments/:assessmentId/sessions",
    ({ params, request }) =>
      HttpResponse.json(
        (() => { const session = startAssessmentSession(studentId(request), String(params.assessmentId)); return { ...session, exercises: session.exercises.map(publicExercise) }; })(),
        { status: 201 },
      ),
  ),
  http.post(
    "*/api/v1/learning/assessment-sessions/:sessionId/exercises/:exerciseId/attempts",
    ({ params, request }) => {
      const attempt = startAssessmentAttempt(
        studentId(request),
        String(params.sessionId),
        String(params.exerciseId),
      );
      return HttpResponse.json({
        id: attempt.id,
        exerciseId: attempt.exerciseId,
        status: attempt.status,
        answer: attempt.answer,
      }, { status: 201 });
    },
  ),
  http.post(
    "*/api/v1/learning/assessment-attempts/:attemptId/submit",
    async ({ params, request }) => {
      const answer = (await request.json()) as ExerciseAnswer;
      if (!answer?.type) {
        return HttpResponse.json(
          { message: "Câu trả lời chưa hợp lệ." },
          { status: 400 },
        );
      }
      saveAssessmentDraft(
        studentId(request),
        String(params.attemptId),
        answer,
      );
      return HttpResponse.json({ saved: true });
    },
  ),
  http.post(
    "*/api/v1/learning/assessment-sessions/:sessionId/complete",
    ({ params, request }) =>
      HttpResponse.json(
        completeAssessmentSession(studentId(request), String(params.sessionId)),
      ),
  ),
  http.get(
    "*/api/v1/learning/skills/:skillId/mastery",
    ({ params, request }) => {
      const skillId = String(params.skillId);
      if (!lessons.some((lesson) => lesson.skills.some((item) => item.skill.id === skillId))) return notFound();
      return HttpResponse.json(getMastery(studentId(request), skillId));
    },
  ),
];
