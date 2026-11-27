import {
  assessment,
  assessmentQuestionSets,
  hintsByExerciseId,
  practiceExercises,
  recognitionPracticeExercises,
  recognitionAssessments,
} from "../features/learning/data/mockLearningData";
import { evaluateAssessmentEvidence } from "../features/learning/domain/mastery";
import { parseVietnameseNumber } from "../features/learning/domain/vietnameseNumbers";
import { sequencingAssessment, sequencingPractice, sequencingQuestionSets } from "../features/learning/data/numberSequencingData";
import { withinTwentyAssessments, withinTwentyPractice, withinTwentyQuestionSets } from "../features/learning/data/withinTwentyData";
import { tensUnitsAssessments, tensUnitsPractice, tensUnitsQuestionSets } from "../features/learning/data/tensUnitsData";
import { hundredAssessments, hundredPractice, hundredQuestionSets } from "../features/learning/data/numbersToHundred";
import { operationsAssessments, operationsPractice, operationsQuestionSets } from "../features/learning/data/operationsData";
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
      optionId: "count-5",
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
      optionId: "count-7",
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

function validHandwriting(exercise: Exercise, value: string) {
  return exercise.skillId === "skill-num-13"
    ? /^[0-9]+$/.test(value) && value.length === String(exercise.displayedNumber).length
    : /^(?:[0-9]|10)$/.test(value);
}

function answerForAssessment(exercise: Exercise): ExerciseAnswer {
  if (exercise.type === "MATCHING") return { type: "MATCHING", pairs: (exercise.matchingPairs ?? []).map(({ leftId, rightId }) => ({ leftId, rightId })) };
  if (exercise.type === "SORTING") return { type: "SORTING", categoryByObjectId: exercise.sortingCorrectCategoryByObjectId ?? {} };
  if (exercise.type === "FILL_BLANK") return { type: "FILL_BLANK", value: exercise.displayedNumber ?? 0 };
  if (exercise.type === "SPEAK_NUMBER") return { type: "SPEAK_NUMBER", transcript: String(exercise.displayedNumber) };
  if (exercise.type === "WRITE_NUMBER") return { type: "WRITE_NUMBER", recognizedValue: String(exercise.displayedNumber) };
  if (exercise.type === "MULTIPLE_CHOICE") {
    if (exercise.comparisonNumbers) { const [a, b] = exercise.comparisonNumbers; return { type: "MULTIPLE_CHOICE", optionId: a < b ? "<" : a > b ? ">" : "=" }; }
    if (exercise.listeningNumber !== undefined) return { type: "MULTIPLE_CHOICE", optionId: `number-${exercise.listeningNumber}` };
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
    optionId: `count-${exercise.objects.length}`,
  };
}

function correctAnswerFor(
  exercise: Exercise,
  context: Attempt["context"] | "PRACTICE",
) {
  return context === "PRACTICE"
    ? practiceAnswerKeys.get(exercise.id) ?? answerForAssessment(exercise)
    : answerForAssessment(exercise);
}

function isCorrect(
  exercise: Exercise,
  answer: ExerciseAnswer,
  context: Attempt["context"] | "PRACTICE",
) {
  if (exercise.type === "FILL_BLANK" && answer.type === "FILL_BLANK") {
    if (exercise.displayedNumber !== undefined) return answer.value === exercise.displayedNumber;
    const sequence = exercise.numberSequence ?? [];
    const missing = sequence.indexOf(null);
    const known = sequence.map((value, index) => ({ value, index })).filter((item): item is { value: number; index: number } => item.value !== null);
    if (missing < 0 || known.length < 2) return false;
    const step = (known[1].value - known[0].value) / (known[1].index - known[0].index);
    return answer.value === known[0].value + step * (missing - known[0].index);
  }
  if (exercise.type === "ORDERING" && answer.type === "ORDERING") {
    const given = exercise.orderingNumbers ?? [];
    const expected = [...given].sort((a, b) => exercise.orderDirection === "DESCENDING" ? b - a : a - b);
    return answer.numbers.length === expected.length && answer.numbers.every((value, index) => value === expected[index]);
  }
  if (exercise.type === "SPEAK_NUMBER" && answer.type === "SPEAK_NUMBER") {
    return (
      parseVietnameseNumber(answer.transcript) === exercise.displayedNumber
    );
  }
  if (exercise.type === "WRITE_NUMBER" && answer.type === "WRITE_NUMBER") {
    return answer.recognizedValue === String(exercise.displayedNumber);
  }
  if (exercise.type === "MATCHING" && answer.type === "MATCHING") {
    const expected = exercise.matchingPairs ?? [];
    return answer.pairs.length === expected.length && new Set(answer.pairs.map((pair) => pair.leftId)).size === expected.length && new Set(answer.pairs.map((pair) => pair.rightId)).size === expected.length && answer.pairs.every((pair) => expected.some((item) => item.leftId === pair.leftId && item.rightId === pair.rightId));
  }
  if (exercise.type === "SORTING" && answer.type === "SORTING") {
    const expected = exercise.sortingCorrectCategoryByObjectId ?? {};
    return Object.keys(expected).length === Object.keys(answer.categoryByObjectId).length && Object.entries(expected).every(([id, category]) => answer.categoryByObjectId[id] === category);
  }
  if (exercise.type === "PLACE_VALUE" && answer.type === "PLACE_VALUE") return answer.tens === Math.floor((exercise.displayedNumber ?? 0) / 10) && answer.units === (exercise.displayedNumber ?? 0) % 10;
  if (exercise.type === "OPS_ACTIVITY" && answer.type === "OPS_ACTIVITY" && exercise.operations) {
    const data = exercise.operations;
    const result = data.operator === "+" ? data.left + data.right : data.left - data.right;
    if (data.mode === "CHOICE") { const option = exercise.options?.[answer.value ?? -1]; return option?.id === (exercise.skillId === "skill-ops-03" || exercise.skillId === "skill-ops-04" ? "correct" : `result-${result}`); }
    if (answer.value !== result) return false;
    if (data.mode === "ADD_OBJECTS" || data.mode === "REMOVE_OBJECTS" || data.mode === "GROUP_SPLIT") return answer.selectedIds.length === data.right;
    if (data.mode === "TEN_FRAME") return answer.cells.filter((cell) => cell === "A").length === data.left && answer.cells.filter((cell) => cell === "B").length === data.right;
    if (data.mode === "NUMBER_LINE") return answer.jumps === data.right && answer.position === result;
    return true;
  }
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
    return sameIds(answer.objectIds, key.objectIds) && answer.optionId === key.optionId;
  }
  return false;
}

function validateSequenceAnswer(exercise: Exercise, answer: ExerciseAnswer) {
  if (answer.type === "OPS_ACTIVITY") {
    const config = exercise.operations;
    if (!config || !Number.isInteger(answer.value) || answer.value === null || answer.value < 0 || answer.value > (config.mode === "CHOICE" ? (exercise.options?.length ?? 0) - 1 : 10) || !Array.isArray(answer.selectedIds) || !Array.isArray(answer.cells) || answer.cells.length !== 10 || answer.cells.some((cell) => cell !== null && cell !== "A" && cell !== "B") || !Number.isInteger(answer.position) || answer.position < 0 || answer.position > 10 || !Number.isInteger(answer.jumps) || answer.jumps < 0 || answer.jumps > 10) throw new Error("Em hãy hoàn thành câu trả lời.");
    const available = config.mode === "ADD_OBJECTS" ? config.right : config.left;
    if (new Set(answer.selectedIds).size !== answer.selectedIds.length || answer.selectedIds.some((id) => !Array.from({ length: available }, (_, index) => `item-${index + 1}`).includes(id))) throw new Error("Đồ vật được chọn chưa hợp lệ.");
  }
  if (answer.type === "PLACE_VALUE" && (![answer.tens, answer.units].every((value) => Number.isInteger(value) && value >= 0 && value <= 9))) throw new Error("Em hãy chọn số chục và đơn vị từ 0 đến 9.");
  if (answer.type === "SORTING" && (Object.keys(answer.categoryByObjectId).length !== exercise.objects.length || exercise.objects.some((item) => !exercise.sortingCategories?.some((category) => category.id === answer.categoryByObjectId[item.id])))) throw new Error("Em hãy phân loại tất cả thẻ.");
  if (answer.type === "MATCHING" && (answer.pairs.length !== (exercise.matchingPairs?.length ?? 0) || new Set(answer.pairs.map((pair) => pair.leftId)).size !== answer.pairs.length || new Set(answer.pairs.map((pair) => pair.rightId)).size !== answer.pairs.length || answer.pairs.some((pair) => !exercise.matchingPairs?.some((item) => item.leftId === pair.leftId) || !exercise.matchingPairs?.some((item) => item.rightId === pair.rightId)))) throw new Error("Em hãy nối đủ các thẻ.");
  const maximum = Number(exercise.skillId.slice(-2)) >= 11 ? 100 : exercise.skillId === "skill-num-04" ? 10 : 20;
  if (answer.type === "FILL_BLANK" && (!Number.isInteger(answer.value) || answer.value < 0 || answer.value > maximum)) {
    throw new Error(`Em hãy nhập một số từ 0 đến ${maximum}.`);
  }
  if (answer.type === "ORDERING") {
    const expected = [...(exercise.orderingNumbers ?? [])].sort((a, b) => a - b);
    if (expected.length === 0 || !Array.isArray(answer.numbers) || answer.numbers.length !== expected.length ||
      [...answer.numbers].sort((a, b) => a - b).some((value, index) => value !== expected[index])) {
      throw new Error("Em hãy sắp xếp tất cả các thẻ số.");
    }
  }
}

function evidenceFor(answer: ExerciseAnswer) {
  const objectIds =
    answer.type === "MULTIPLE_CHOICE" ||
    answer.type === "SPEAK_NUMBER" ||
    answer.type === "WRITE_NUMBER" ||
    answer.type === "FILL_BLANK" ||
    answer.type === "ORDERING" ||
    answer.type === "MATCHING" ||
    answer.type === "SORTING" ||
    answer.type === "PLACE_VALUE" ||
    answer.type === "OPS_ACTIVITY"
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
  const exercise = [...practiceExercises, ...recognitionPracticeExercises, ...sequencingPractice, ...withinTwentyPractice, ...tensUnitsPractice, ...hundredPractice, ...operationsPractice].find(
    (item) => item.id === exerciseId,
  );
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

function gradeResult(id: string, correct: boolean, type?: Exercise["type"]): GradeResult {
  const sequencing = type === "FILL_BLANK" || type === "ORDERING";
  return {
    attemptId: id,
    correct,
    feedback: type === "MATCHING" || type === "SORTING" || type === "PLACE_VALUE" || type === "OPS_ACTIVITY" ? correct ? "Chính xác! Em đã làm đúng." : "Chưa đúng rồi. Em hãy quan sát và thử lại nhé." : sequencing
      ? correct ? "Chính xác! Em đã tìm đúng thứ tự." : "Chưa đúng rồi. Em hãy quan sát lại thứ tự các số."
      : correct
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
  if (answer.type !== exercise.type) {
    throw new Error("Câu trả lời không phù hợp với bài tập.");
  }
  validateSequenceAnswer(exercise, answer);
  if (
    answer.type === "SPEAK_NUMBER" &&
    parseVietnameseNumber(answer.transcript) === null
  ) {
    throw new Error("Mình chưa nghe rõ. Em hãy thử nói lại nhé.");
  }
  if (
    answer.type === "WRITE_NUMBER" &&
    !validHandwriting(exercise, answer.recognizedValue)
  ) {
    throw new Error("Mình chưa nhìn rõ. Em hãy thử viết lại nhé.");
  }
  const correct = isCorrect(exercise, answer, "PRACTICE");
  const result = gradeResult(run.id, correct, exercise.type);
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
    lessonId:
      store.assessmentSessions.find(
        (session) => session.id === assessmentSessionId,
      )?.assessmentId === assessment.id
        ? assessment.lessonId
        : store.assessmentSessions.find((session) => session.id === assessmentSessionId)?.assessmentId === sequencingAssessment.id
          ? sequencingAssessment.lessonId
        : ([...recognitionAssessments, ...withinTwentyAssessments, ...tensUnitsAssessments, ...hundredAssessments, ...operationsAssessments].find(
            (item) =>
              item.id ===
              store.assessmentSessions.find(
                (session) => session.id === assessmentSessionId,
              )?.assessmentId,
          )?.lessonId ?? ""),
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
  if (answer.type !== exercise.type) {
    throw new Error("Câu trả lời không phù hợp với bài tập.");
  }
  validateSequenceAnswer(exercise, answer);
  if (
    answer.type === "SPEAK_NUMBER" &&
    parseVietnameseNumber(answer.transcript) === null
  ) {
    throw new Error("Mình chưa nghe rõ. Em hãy thử nói lại nhé.");
  }
  if (
    answer.type === "WRITE_NUMBER" &&
    !validHandwriting(exercise, answer.recognizedValue)
  ) {
    throw new Error("Mình chưa nhìn rõ. Em hãy thử viết lại nhé.");
  }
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

export function saveAssessmentDraft(studentId: string, attemptId: string, answer: ExerciseAnswer) {
  const store = studentStore(studentId);
  const attempt = store.attempts.find((item) => item.id === attemptId);
  const session = store.assessmentSessions.find((item) => item.id === attempt?.assessmentSessionId);
  if (!attempt || !session || session.status !== "IN_PROGRESS" || attempt.status !== "IN_PROGRESS") {
    throw new Error("Lượt kiểm tra không còn khả dụng.");
  }
  const exercise = assessmentExerciseForAttempt(store, attempt);
  if (answer.type !== exercise.type ||
    (answer.type === "SPEAK_NUMBER" && parseVietnameseNumber(answer.transcript) === null) ||
    (answer.type === "WRITE_NUMBER" && !validHandwriting(exercise, answer.recognizedValue))) {
    throw new Error("Câu trả lời chưa hợp lệ.");
  }
  validateSequenceAnswer(exercise, answer);
  attempt.answer = structuredClone(answer);
}

function freezeSnapshot(exercise: Exercise): Exercise {
  const snapshot: Exercise = {
    ...exercise,
    objects: exercise.objects.map((item) => Object.freeze({ ...item })),
    options: exercise.options?.map((option) => Object.freeze({ ...option })),
    numberSequence: exercise.numberSequence ? [...exercise.numberSequence] : undefined,
    orderingNumbers: exercise.orderingNumbers ? [...exercise.orderingNumbers] : undefined,
    operations: exercise.operations ? Object.freeze({ ...exercise.operations }) : undefined,
    matchingPairs: exercise.matchingPairs?.map((pair) => Object.freeze({ ...pair })),
    sortingCategories: exercise.sortingCategories?.map((category) => Object.freeze({ ...category })),
    sortingCorrectCategoryByObjectId: exercise.sortingCorrectCategoryByObjectId ? Object.freeze({ ...exercise.sortingCorrectCategoryByObjectId }) : undefined,
  };
  Object.freeze(snapshot.objects);
  if (snapshot.options) Object.freeze(snapshot.options);
  if (snapshot.numberSequence) Object.freeze(snapshot.numberSequence);
  if (snapshot.orderingNumbers) Object.freeze(snapshot.orderingNumbers);
  if (snapshot.matchingPairs) Object.freeze(snapshot.matchingPairs);
  if (snapshot.sortingCategories) Object.freeze(snapshot.sortingCategories);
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
          (attempt.status === "SUBMITTED" || Boolean(attempt.answer)),
      )
      .map((attempt) => attempt.exerciseId),
  };
}

export function startAssessmentSession(
  studentId: string,
  assessmentId: string,
): AssessmentSessionStart {
  const selectedAssessment = [assessment, ...recognitionAssessments, sequencingAssessment, ...withinTwentyAssessments, ...tensUnitsAssessments, ...hundredAssessments, ...operationsAssessments].find(
    (item) => item.id === assessmentId,
  );
  if (!selectedAssessment) {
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
    assessmentId === assessment.id
      ? assessmentQuestionSets[
          priorSessions.length % assessmentQuestionSets.length
        ]
      : assessmentId === sequencingAssessment.id
        ? sequencingQuestionSets[priorSessions.length % sequencingQuestionSets.length]
      : withinTwentyQuestionSets[assessmentId]
        ? withinTwentyQuestionSets[assessmentId]![priorSessions.length % withinTwentyQuestionSets[assessmentId]!.length]
      : tensUnitsQuestionSets[assessmentId]
        ? tensUnitsQuestionSets[assessmentId]![priorSessions.length % tensUnitsQuestionSets[assessmentId]!.length]
      : hundredQuestionSets[assessmentId]
        ? hundredQuestionSets[assessmentId]![priorSessions.length % hundredQuestionSets[assessmentId]!.length]
      : operationsQuestionSets[assessmentId]
        ? operationsQuestionSets[assessmentId]![priorSessions.length % operationsQuestionSets[assessmentId]!.length]
      : {
          version: `${assessmentId}-v1`,
          exercises: (() => {
            const sequence = [0, 4, 8, 1, 5, 9, 2, 6, 10, 3, 7];
            const offset = Math.floor(Math.random() * sequence.length);
            const ordered = [...sequence.slice(offset), ...sequence.slice(0, offset)];
            if (Math.random() < 0.5) ordered.reverse();
            return ordered.map((number) => {
              const exercise = selectedAssessment.exercises.find(
                (item) => item.displayedNumber === number,
              );
              if (!exercise) throw new Error("Thiếu câu hỏi kiểm tra.");
              return exercise;
            });
          })(),
        };
  if (!questionSet) throw new Error("Chưa có bộ câu hỏi kiểm tra.");
  const session: AssessmentSession = {
    id: `assessment-session-${crypto.randomUUID()}`,
    assessmentId,
    studentId,
    skillId: selectedAssessment.exercises[0]?.skillId ?? "skill-num-01",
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
      evaluateAssessmentEvidence(attempts, session.skillId).recommendation,
    );
  }
  if (attempts.length === session.totalCount && attempts.every((attempt) => attempt.answer)) {
    for (const attempt of attempts) {
      if (attempt.status === "IN_PROGRESS" && attempt.answer) {
        submitAssessmentAttempt(studentId, attempt.id, attempt.answer);
      }
    }
  }
  if (
    attempts.length !== session.totalCount ||
    attempts.some((attempt) => attempt.status !== "SUBMITTED")
  ) {
    throw new Error(
      "Em hãy lưu câu trả lời cho tất cả câu hỏi trước khi nộp bài.",
    );
  }
  const evaluation = evaluateAssessmentEvidence(attempts, session.skillId);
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
  const evaluation = evaluateAssessmentEvidence(attempts, session.skillId);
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
