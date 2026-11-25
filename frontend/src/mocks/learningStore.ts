import {
  assessment,
  assessmentQuestionSets,
  hintsByExerciseId,
  practiceExercises,
} from "../features/learning/data/mockLearningData";
import { evaluateAssessmentEvidence } from "../features/learning/domain/mastery";
import type {
  AssessmentResult,
  AssessmentSession,
  AssessmentSessionStart,
  Attempt,
  Exercise,
  ExerciseAnswer,
  ExerciseChatContext,
  GradeResult,
  Hint,
  LearningEvent,
  Mastery,
  PracticeProgress,
  PracticeRun,
  PracticeSummary,
} from "../types/learning";

type StudentStore = {
  /** Immutable assessment evidence history only. */
  attempts: Attempt[];
  /** A temporary/current run per practice exercise, replaced on an explicit retry. */
  practiceRunsByExerciseId: Record<string, PracticeRun>;
  /** One latest outcome per student and practice exercise. */
  practiceProgressByExerciseId: Record<string, PracticeProgress>;
  /** Assessment audit events only; practice events are intentionally transient. */
  learningEvents: LearningEvent[];
  assessmentSessions: AssessmentSession[];
  sessionExercises: Record<string, Exercise[]>;
  masteryBySkillId: Record<string, Mastery>;
};

const stores = new Map<string, StudentStore>();

const practiceAnswerKeys = new Map<string, ExerciseAnswer>([
  ["exercise-n01-01", { type: "MULTIPLE_CHOICE", optionId: "three" }],
  [
    "exercise-n01-02",
    {
      type: "TAP_TO_COUNT",
      objectIds: ["star-1", "star-2", "star-3", "star-4", "star-5"],
    },
  ],
  [
    "exercise-n01-03",
    { type: "DRAG_DROP", itemIds: ["ball-1", "ball-2", "ball-3", "ball-4"] },
  ],
  ["exercise-n01-04", { type: "MULTIPLE_CHOICE", optionId: "six" }],
  [
    "exercise-n01-05",
    {
      type: "TAP_TO_COUNT",
      objectIds: [
        "mixed-star-1",
        "mixed-star-2",
        "mixed-star-3",
        "mixed-star-4",
        "mixed-star-5",
        "mixed-star-6",
        "mixed-star-7",
      ],
    },
  ],
  [
    "exercise-n01-06",
    {
      type: "DRAG_DROP",
      itemIds: Array.from({ length: 9 }, (_, index) => `tomato-${index + 1}`),
    },
  ],
  ["exercise-n01-07", { type: "MULTIPLE_CHOICE", optionId: "ten" }],
]);

function studentStore(studentId: string): StudentStore {
  if (studentId === "__not-a-student__") {
    throw new Error("Chỉ học sinh mới có thể truy cập dữ liệu học tập.");
  }
  const current = stores.get(studentId);
  if (current) return current;
  const created: StudentStore = {
    attempts: [],
    practiceRunsByExerciseId: {},
    practiceProgressByExerciseId: {},
    learningEvents: [],
    assessmentSessions: [],
    sessionExercises: {},
    masteryBySkillId: {},
  };
  stores.set(studentId, created);
  return created;
}

function now() {
  return new Date().toISOString();
}

function addAssessmentEvent(
  store: StudentStore,
  studentId: string,
  event: Omit<LearningEvent, "id" | "studentId" | "occurredAt">,
) {
  store.learningEvents.push({
    id: `event-${crypto.randomUUID()}`,
    studentId,
    occurredAt: now(),
    ...event,
  });
}

function sameIds(actual: string[], expected: string[]) {
  return (
    actual.length === expected.length &&
    actual.every((id) => expected.includes(id)) &&
    new Set(actual).size === actual.length
  );
}

function answerForAssessment(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "MULTIPLE_CHOICE") {
    const option = exercise.options?.find(
      (item) => item.label === String(exercise.objects.length),
    );
    if (!option) throw new Error("Mock assessment answer key is unavailable.");
    return { type: "MULTIPLE_CHOICE", optionId: option.id };
  }
  if (exercise.type === "DRAG_DROP") {
    return {
      type: "DRAG_DROP",
      itemIds: exercise.objects
        .slice(0, exercise.targetCount ?? exercise.objects.length)
        .map((item) => item.id),
    };
  }
  return {
    type: "TAP_TO_COUNT",
    objectIds: exercise.objects.map((item) => item.id),
  };
}

function correctAnswerFor(
  exercise: Exercise,
  context: Attempt["context"] | "PRACTICE",
) {
  return context === "PRACTICE"
    ? practiceAnswerKeys.get(exercise.id)
    : answerForAssessment(exercise);
}

function isCorrect(
  exercise: Exercise,
  answer: ExerciseAnswer,
  context: Attempt["context"] | "PRACTICE",
) {
  const key = correctAnswerFor(exercise, context);
  if (!key || key.type !== answer.type) return false;
  if (key.type === "MULTIPLE_CHOICE" && answer.type === "MULTIPLE_CHOICE") {
    return key.optionId === answer.optionId;
  }
  if (key.type === "DRAG_DROP" && answer.type === "DRAG_DROP") {
    const validObjectIds = new Set(exercise.objects.map((item) => item.id));
    return (
      answer.itemIds.length === key.itemIds.length &&
      new Set(answer.itemIds).size === answer.itemIds.length &&
      answer.itemIds.every((itemId) => validObjectIds.has(itemId))
    );
  }
  if (key.type === "TAP_TO_COUNT" && answer.type === "TAP_TO_COUNT") {
    return sameIds(answer.objectIds, key.objectIds);
  }
  return false;
}

function evidenceFor(answer: ExerciseAnswer) {
  const objectIds =
    answer.type === "MULTIPLE_CHOICE"
      ? undefined
      : answer.type === "TAP_TO_COUNT"
        ? answer.objectIds
        : answer.itemIds;
  return {
    countedEvidence:
      answer.type === "MULTIPLE_CHOICE" ||
      (objectIds !== undefined &&
        objectIds.length > 0 &&
        new Set(objectIds).size === objectIds.length),
    interactionEvidence: objectIds
      ? {
          selectedObjectIds: objectIds,
          duplicateObjectIds:
            objectIds.length === new Set(objectIds).size ? [] : objectIds,
        }
      : undefined,
  };
}

function practiceExercise(exerciseId: string) {
  const exercise = practiceExercises.find((item) => item.id === exerciseId);
  if (!exercise) throw new Error("Không tìm thấy bài luyện tập.");
  return exercise;
}

function assessmentExerciseForAttempt(store: StudentStore, attempt: Attempt) {
  const exercise = attempt.assessmentSessionId
    ? store.sessionExercises[attempt.assessmentSessionId]?.find(
        (item) => item.id === attempt.exerciseId,
      )
    : undefined;
  if (!exercise) throw new Error("Không tìm thấy câu hỏi của lượt kiểm tra.");
  return exercise;
}

function gradeResult(id: string, correct: boolean): GradeResult {
  return {
    attemptId: id,
    correct,
    feedback: correct
      ? "Chính xác! Em đã đếm rất cẩn thận."
      : "Chưa đúng rồi. Em có thể thử lại và đếm từng đồ vật một lần.",
  };
}

function createPracticeRun(
  studentId: string,
  exercise: Exercise,
  lessonId: string,
): PracticeRun {
  return {
    id: `practice-run-${crypto.randomUUID()}`,
    studentId,
    exerciseId: exercise.id,
    exerciseVersionId: exercise.versionId,
    lessonId,
    skillId: exercise.skillId,
    startedAt: now(),
    status: "IN_PROGRESS",
    hintCount: 0,
    shownHints: [],
  };
}

export function openPracticeExercise(
  studentId: string,
  exerciseId: string,
  lessonId: string,
): { progress?: PracticeProgress; run?: PracticeRun } {
  const store = studentStore(studentId);
  const exercise = practiceExercise(exerciseId);
  const run = store.practiceRunsByExerciseId[exerciseId];
  if (run?.status === "IN_PROGRESS") return { run };
  const progress = store.practiceProgressByExerciseId[exerciseId];
  if (progress) return { progress };
  const nextRun = createPracticeRun(studentId, exercise, lessonId);
  store.practiceRunsByExerciseId[exerciseId] = nextRun;
  return { run: nextRun };
}

export function restartPracticeRun(
  studentId: string,
  exerciseId: string,
  lessonId: string,
) {
  const store = studentStore(studentId);
  const exercise = practiceExercise(exerciseId);
  const current = store.practiceRunsByExerciseId[exerciseId];
  if (current?.status === "IN_PROGRESS") return current;
  const nextRun = createPracticeRun(studentId, exercise, lessonId);
  store.practiceRunsByExerciseId[exerciseId] = nextRun;
  return nextRun;
}

function practiceRunForId(store: StudentStore, runId: string) {
  return Object.values(store.practiceRunsByExerciseId).find(
    (run) => run.id === runId,
  );
}

export function submitPracticeRun(
  studentId: string,
  runId: string,
  answer: ExerciseAnswer,
): GradeResult {
  const store = studentStore(studentId);
  const run = practiceRunForId(store, runId);
  if (!run || run.studentId !== studentId) {
    throw new Error("Lượt luyện tập không còn khả dụng.");
  }
  if (run.status === "SUBMITTED" && run.result) return run.result;

  const exercise = practiceExercise(run.exerciseId);
  const correct = isCorrect(exercise, answer, "PRACTICE");
  const result = gradeResult(run.id, correct);
  const previous = store.practiceProgressByExerciseId[exercise.id];
  const submittedAt = now();

  run.answerDraft = answer;
  run.result = result;
  run.status = "SUBMITTED";
  run.submittedAt = submittedAt;
  store.practiceProgressByExerciseId[exercise.id] = {
    studentId,
    exerciseId: exercise.id,
    exerciseVersionId: exercise.versionId,
    lessonId: run.lessonId,
    skillId: exercise.skillId,
    latestCorrect: correct,
    latestAnswer: answer,
    latestInteractionType: exercise.type,
    totalTries: (previous?.totalTries ?? 0) + 1,
    lastHintCount: run.hintCount,
    lastPracticedAt: submittedAt,
  };
  return result;
}

export function getPracticeProgress(studentId: string, exerciseId: string) {
  return studentStore(studentId).practiceProgressByExerciseId[exerciseId];
}

export function getPracticeSummary(
  studentId: string,
  lessonId: string,
): PracticeSummary {
  const progress = Object.values(
    studentStore(studentId).practiceProgressByExerciseId,
  ).filter((item) => item.lessonId === lessonId);
  const latestCorrectCount = progress.filter(
    (item) => item.latestCorrect,
  ).length;
  const timestamps = progress.map((item) => item.lastPracticedAt).sort();
  return {
    lessonId,
    practicedExerciseCount: progress.length,
    latestCorrectCount,
    latestIncorrectCount: progress.length - latestCorrectCount,
    latestIndependentCorrectCount: progress.filter(
      (item) => item.latestCorrect && item.lastHintCount === 0,
    ).length,
    totalTries: progress.reduce((total, item) => total + item.totalTries, 0),
    lastPracticedAt: timestamps.at(-1),
  };
}

export function getNextPracticeHint(
  studentId: string,
  runId: string,
): Hint | null {
  const store = studentStore(studentId);
  const run = practiceRunForId(store, runId);
  if (!run || run.studentId !== studentId || run.status !== "IN_PROGRESS") {
    throw new Error("Gợi ý không khả dụng cho lượt luyện tập này.");
  }
  const next = hintsByExerciseId[run.exerciseId]?.find(
    (hint) =>
      !run.shownHints.some(
        (shownHint) => shownHint.sequenceNumber === hint.sequenceNumber,
      ),
  );
  if (!next) return null;
  run.shownHints.push(next);
  run.hintCount = run.shownHints.length;
  return next;
}

export function getPracticeHints(studentId: string, runId: string): Hint[] {
  const run = practiceRunForId(studentStore(studentId), runId);
  return run?.studentId === studentId ? [...run.shownHints] : [];
}

export function getExerciseChatContext(
  studentId: string,
  exerciseId: string,
  chatSessionId = `chat-${crypto.randomUUID()}`,
): ExerciseChatContext {
  const store = studentStore(studentId);
  const exercise = practiceExercise(exerciseId);
  const run = store.practiceRunsByExerciseId[exerciseId];
  const progress = store.practiceProgressByExerciseId[exerciseId];
  return {
    chatSessionId,
    exerciseId: exercise.id,
    exerciseVersionId: exercise.versionId,
    skillId: exercise.skillId,
    exerciseType: exercise.type,
    instruction: exercise.instruction,
    objects: exercise.objects.map((item) => ({ ...item })),
    options: exercise.options?.map((option) => ({ ...option })),
    currentHintStep: run?.hintCount ?? 0,
    latestGradingResult: progress
      ? gradeResult("latest-practice-result", progress.latestCorrect)
      : undefined,
  };
}

function createAssessmentAttempt(
  store: StudentStore,
  studentId: string,
  exercise: Exercise,
  assessmentSessionId: string,
) {
  const attempt: Attempt = {
    id: `attempt-${crypto.randomUUID()}`,
    studentId,
    exerciseId: exercise.id,
    exerciseVersionId: exercise.versionId,
    representationId: exercise.representationId,
    lessonId: assessment.lessonId,
    context: "ASSESSMENT",
    assessmentSessionId,
    attemptNumber:
      store.attempts.filter(
        (item) => item.assessmentSessionId === assessmentSessionId,
      ).length + 1,
    status: "IN_PROGRESS",
    startedAt: now(),
    hintCount: 0,
  };
  store.attempts.push(attempt);
  addAssessmentEvent(store, studentId, {
    eventType: "EXERCISE_STARTED",
    attemptId: attempt.id,
    lessonId: attempt.lessonId,
    assessmentSessionId,
  });
  return attempt;
}

export function submitAssessmentAttempt(
  studentId: string,
  attemptId: string,
  answer: ExerciseAnswer,
): GradeResult {
  const store = studentStore(studentId);
  const attempt = store.attempts.find((item) => item.id === attemptId);
  if (!attempt || attempt.studentId !== studentId) {
    throw new Error("Không tìm thấy lượt kiểm tra.");
  }
  if (attempt.status === "SUBMITTED") {
    return gradeResult(attempt.id, attempt.correct === true);
  }

  const exercise = assessmentExerciseForAttempt(store, attempt);
  const evidence = evidenceFor(answer);
  const submittedAt = now();
  attempt.answer = answer;
  attempt.correct = isCorrect(exercise, answer, "ASSESSMENT");
  attempt.countedEvidence = evidence.countedEvidence;
  attempt.interactionEvidence = evidence.interactionEvidence;
  attempt.interactionType = exercise.type;
  attempt.submittedAt = submittedAt;
  attempt.durationMs = Math.max(
    0,
    new Date(submittedAt).getTime() - new Date(attempt.startedAt).getTime(),
  );
  attempt.status = "SUBMITTED";
  addAssessmentEvent(store, studentId, {
    eventType: "ANSWER_SUBMITTED",
    attemptId,
    lessonId: attempt.lessonId,
    assessmentSessionId: attempt.assessmentSessionId,
  });
  addAssessmentEvent(store, studentId, {
    eventType: "EXERCISE_COMPLETED",
    attemptId,
    lessonId: attempt.lessonId,
    assessmentSessionId: attempt.assessmentSessionId,
  });
  return gradeResult(attempt.id, attempt.correct);
}

function freezeSnapshot(exercise: Exercise): Exercise {
  const snapshot: Exercise = {
    ...exercise,
    objects: exercise.objects.map((item) => Object.freeze({ ...item })),
    options: exercise.options?.map((option) => Object.freeze({ ...option })),
  };
  Object.freeze(snapshot.objects);
  if (snapshot.options) Object.freeze(snapshot.options);
  return Object.freeze(snapshot);
}

function assessmentSessionStart(
  store: StudentStore,
  session: AssessmentSession,
): AssessmentSessionStart {
  return {
    ...session,
    exercises: store.sessionExercises[session.id] ?? [],
    submittedExerciseIds: store.attempts
      .filter(
        (attempt) =>
          attempt.assessmentSessionId === session.id &&
          attempt.status === "SUBMITTED",
      )
      .map((attempt) => attempt.exerciseId),
  };
}

export function startAssessmentSession(
  studentId: string,
  assessmentId: string,
): AssessmentSessionStart {
  if (assessmentId !== assessment.id) {
    throw new Error("Không tìm thấy bài kiểm tra.");
  }
  const store = studentStore(studentId);
  const active = store.assessmentSessions.find(
    (session) =>
      session.assessmentId === assessmentId && session.status === "IN_PROGRESS",
  );
  if (active) return assessmentSessionStart(store, active);

  const priorSessions = store.assessmentSessions.filter(
    (session) => session.assessmentId === assessmentId,
  );
  const questionSet =
    assessmentQuestionSets[
      priorSessions.length % assessmentQuestionSets.length
    ];
  if (!questionSet) throw new Error("Chưa có bộ câu hỏi kiểm tra.");
  const session: AssessmentSession = {
    id: `assessment-session-${crypto.randomUUID()}`,
    assessmentId,
    studentId,
    skillId: "skill-num-01",
    startedAt: now(),
    status: "IN_PROGRESS",
    questionSetVersion: questionSet.version,
    exerciseVersionIds: questionSet.exercises.map(
      (exercise) => exercise.versionId,
    ),
    totalCount: questionSet.exercises.length,
    attemptNumber: priorSessions.length + 1,
  };
  store.assessmentSessions.push(session);
  store.sessionExercises[session.id] =
    questionSet.exercises.map(freezeSnapshot);
  addAssessmentEvent(store, studentId, {
    eventType: "ASSESSMENT_STARTED",
    assessmentSessionId: session.id,
  });
  return assessmentSessionStart(store, session);
}

export function startAssessmentAttempt(
  studentId: string,
  sessionId: string,
  exerciseId: string,
) {
  const store = studentStore(studentId);
  const session = store.assessmentSessions.find(
    (item) => item.id === sessionId,
  );
  if (
    !session ||
    session.studentId !== studentId ||
    session.status !== "IN_PROGRESS"
  ) {
    throw new Error("Lượt kiểm tra không còn khả dụng.");
  }
  const existing = store.attempts.find(
    (attempt) =>
      attempt.assessmentSessionId === sessionId &&
      attempt.exerciseId === exerciseId,
  );
  if (existing) return existing;
  const exercise = store.sessionExercises[sessionId]?.find(
    (item) => item.id === exerciseId,
  );
  if (!exercise) throw new Error("Câu hỏi không thuộc lượt kiểm tra này.");
  return createAssessmentAttempt(store, studentId, exercise, sessionId);
}

export function completeAssessmentSession(
  studentId: string,
  sessionId: string,
): AssessmentResult {
  const store = studentStore(studentId);
  const session = store.assessmentSessions.find(
    (item) => item.id === sessionId,
  );
  if (!session || session.studentId !== studentId) {
    throw new Error("Không tìm thấy lượt kiểm tra.");
  }
  const attempts = store.attempts.filter(
    (attempt) => attempt.assessmentSessionId === sessionId,
  );
  if (session.status === "COMPLETED") {
    return assessmentResultFromSession(
      session,
      attempts,
      evaluateAssessmentEvidence(attempts).recommendation,
    );
  }
  if (
    attempts.length !== session.totalCount ||
    attempts.some((attempt) => attempt.status !== "SUBMITTED")
  ) {
    throw new Error(
      "Em hãy lưu câu trả lời cho tất cả câu hỏi trước khi nộp bài.",
    );
  }
  const evaluation = evaluateAssessmentEvidence(attempts);
  session.status = "COMPLETED";
  session.completedAt = now();
  session.correctCount = evaluation.correctCount;
  const currentMastery = store.masteryBySkillId[session.skillId];
  store.masteryBySkillId[session.skillId] = {
    studentId,
    skillId: session.skillId,
    level: currentMastery?.level === "MASTERED" ? "MASTERED" : evaluation.level,
    attemptCount: attempts.length,
    lastAssessedAt: session.completedAt,
  };
  addAssessmentEvent(store, studentId, {
    eventType: "ASSESSMENT_COMPLETED",
    assessmentSessionId: session.id,
  });
  return assessmentResultFromSession(
    session,
    attempts,
    evaluation.recommendation,
  );
}

function assessmentResultFromSession(
  session: AssessmentSession,
  attempts: Attempt[],
  recommendation = "Bài kiểm tra này đã được hoàn thành.",
): AssessmentResult {
  const evaluation = evaluateAssessmentEvidence(attempts);
  return {
    sessionId: session.id,
    assessmentId: session.assessmentId,
    correctCount: session.correctCount ?? evaluation.correctCount,
    total: session.totalCount,
    countedEvidence: evaluation.hasCountingEvidence,
    mastery: evaluation.level,
    recommendation,
  };
}

export function getMastery(studentId: string, skillId: string): Mastery {
  return (
    studentStore(studentId).masteryBySkillId[skillId] ?? {
      studentId,
      skillId,
      level: "NOT_STARTED",
      attemptCount: 0,
    }
  );
}

export function getStudentStoreForTest(studentId: string) {
  return studentStore(studentId);
}

export function resetLearningStore() {
  stores.clear();
}

export const privateMockExerciseCount = practiceExercises.length;
