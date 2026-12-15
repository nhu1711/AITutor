export type LessonSkillRole = "PRIMARY" | "SUPPORTING";
export type ExerciseType =
  | "MULTIPLE_CHOICE"
  | "DRAG_DROP"
  | "TAP_TO_COUNT"
  | "SPEAK_NUMBER"
  | "WRITE_NUMBER"
  | "FILL_BLANK"
  | "ORDERING"
  | "MATCHING"
  | "SORTING"
  | "PLACE_VALUE"
  | "OPS_ACTIVITY";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type MaterialComponentType =
  | "VIDEO"
  | "IMAGE"
  | "TEXT"
  | "AUDIO"
  | "TTS"
  | "EMBED"
  | "INTERACTIVE";
export type HintSupportLevel = "LOW" | "MEDIUM" | "HIGH";
export type AttemptContext = "PRACTICE" | "ASSESSMENT";
export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED";
export type PracticeRunStatus = "IN_PROGRESS" | "SUBMITTED";
export type AssessmentSessionStatus = "IN_PROGRESS" | "COMPLETED" | "ABANDONED";
export type MasteryLevel =
  "NOT_STARTED" | "DEVELOPING" | "NEARLY_MASTERED" | "MASTERED";

export type Grade = {
  id: string;
  code: string;
  name: string;
  description: string;
};

export type Subject = {
  id: string;
  gradeId: string;
  code: string;
  name: string;
  description: string;
  available: boolean;
};

export type Topic = {
  id: string;
  subjectId: string;
  code: string;
  name: string;
  description: string;
};

export type LearningOutcome = {
  id: string;
  code: string;
  description: string;
};

export type Skill = {
  id: string;
  code: string;
  name: string;
  observableIndicator: string;
  prerequisiteSkillIds?: string[];
  learningOutcome: LearningOutcome;
  additionalLearningOutcomes?: LearningOutcome[];
};

export type LessonSkill = {
  skill: Skill;
  role: LessonSkillRole;
};

export type Lesson = {
  id: string;
  topicId: string;
  code: string;
  title: string;
  summary: string;
  minutes: number;
  skills: LessonSkill[];
};

export type TopicOutline = Topic & {
  lessons: Lesson[];
};

export type LessonVideo =
  | { kind: "NONE" }
  | { kind: "LOCAL"; src: string; captionsSrc?: string; title: string }
  | { kind: "YOUTUBE"; videoId: string; title: string };

export type MaterialComponent = {
  type: MaterialComponentType;
  materialTitle?: string;
  text?: string;
  url?: string;
  mimeType?: string;
  altText?: string;
  transcript?: string;
  youtubeId?: string;
};

export type LearningMaterial = {
  id: string;
  lessonId: string;
  title: string;
  components: MaterialComponent[];
  video: LessonVideo;
};

export type ExerciseObject = {
  id: string;
  label: string;
  symbol: string;
};

export type Exercise = {
  id: string;
  versionId: string;
  representationId: string;
  code: string;
  title: string;
  type: ExerciseType;
  difficulty: Difficulty;
  instruction: string;
  instructionTts: string;
  objects: ExerciseObject[];
  options?: Array<{ id: string; label: string }>;
  dropZoneLabel?: string;
  targetCount?: number;
  displayedNumber?: number;
  numberSequence?: (number | null)[];
  orderingNumbers?: number[];
  orderDirection?: "ASCENDING" | "DESCENDING";
  matchingPairs?: Array<{ leftId: string; leftLabel: string; rightId: string; rightLabel: string }>;
  matchingLeftCards?: Array<{ id: string; label: string; visualCount?: { tens: number; units: number } }>;
  matchingRightCards?: Array<{ id: string; label: string }>;
  sortingCategories?: Array<{ id: string; label: string }>;
  sortingCorrectCategoryByObjectId?: Record<string, string>;
  placeValueMode?: "BUILD" | "DECOMPOSE";
  comparisonNumbers?: [number, number];
  comparisonMode?: "CHOICE" | "DRAG_SIGN";
  listeningNumber?: number;
  visualCount?: { tens: number; units: number };
  operations?: { mode: "ADD_OBJECTS" | "REMOVE_OBJECTS" | "TEN_FRAME" | "GROUP_SPLIT" | "NUMBER_LINE" | "CALCULATE" | "CHOICE"; left: number; right: number; operator: "+" | "-"; symbol: string; objectLabel: string };
  skillId: string;
};

export type Hint = {
  id: string;
  sequenceNumber: 1 | 2 | 3 | 4;
  supportLevel: HintSupportLevel;
  text: string;
};

export type ExerciseAnswer =
  | { type: "MULTIPLE_CHOICE"; optionId: string }
  | { type: "DRAG_DROP"; itemIds: string[] }
  | { type: "TAP_TO_COUNT"; objectIds: string[]; optionId: string }
  | { type: "SPEAK_NUMBER"; transcript: string }
  | { type: "WRITE_NUMBER"; recognizedValue: string }
  | { type: "FILL_BLANK"; value: number }
  | { type: "ORDERING"; numbers: number[] }
  | { type: "MATCHING"; pairs: Array<{ leftId: string; rightId: string }> }
  | { type: "SORTING"; categoryByObjectId: Record<string, string> }
  | { type: "PLACE_VALUE"; tens: number; units: number }
  | { type: "OPS_ACTIVITY"; selectedIds: string[]; cells: Array<"A" | "B" | null>; position: number; jumps: number; value: number | null };

export type GradeResult = {
  attemptId: string;
  correct: boolean;
  feedback: string;
};

/**
 * Temporary interaction state for a single Practice attempt. It is intentionally
 * separate from assessment attempts and is replaced by the next explicit retry.
 */
export type PracticeRun = {
  id: string;
  studentId: string;
  exerciseId: string;
  exerciseVersionId: string;
  lessonId: string;
  skillId: string;
  startedAt: string;
  submittedAt?: string;
  status: PracticeRunStatus;
  answerDraft?: ExerciseAnswer;
  hintCount: number;
  shownHints: Hint[];
  result?: GradeResult;
};

/** One current result per student and exercise; this is not assessment evidence. */
export type PracticeProgress = {
  studentId: string;
  exerciseId: string;
  exerciseVersionId: string;
  lessonId: string;
  skillId: string;
  latestCorrect: boolean;
  latestAnswer: ExerciseAnswer;
  latestInteractionType: ExerciseType;
  totalTries: number;
  lastHintCount: number;
  lastPracticedAt: string;
};

export type PracticeSummary = {
  lessonId: string;
  practicedExerciseCount: number;
  latestCorrectCount: number;
  latestIncorrectCount: number;
  latestIndependentCorrectCount: number;
  totalTries: number;
  lastPracticedAt?: string;
};

/**
 * Server-issued context for a future per-exercise AI Tutor. It deliberately
 * excludes an answer key and cannot be used to decide mastery.
 */
export type ExerciseChatContext = {
  chatSessionId: string;
  exerciseId: string;
  exerciseVersionId: string;
  skillId: string;
  exerciseType: ExerciseType;
  instruction: string;
  objects: ExerciseObject[];
  options?: Array<{ id: string; label: string }>;
  currentHintStep: number;
  latestGradingResult?: Pick<GradeResult, "correct" | "feedback">;
};

export type Attempt = {
  id: string;
  studentId: string;
  exerciseId: string;
  exerciseVersionId: string;
  representationId: string;
  lessonId: string;
  context: AttemptContext;
  assessmentSessionId?: string;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  submittedAt?: string;
  durationMs?: number;
  answer?: ExerciseAnswer;
  correct?: boolean;
  hintCount: number;
  countedEvidence?: boolean;
  interactionType?: ExerciseType;
  interactionEvidence?: {
    selectedObjectIds?: string[];
    duplicateObjectIds?: string[];
  };
};

export type HintUsage = {
  id: string;
  attemptId: string;
  exerciseVersionId: string;
  sequenceNumber: 1 | 2 | 3 | 4;
  supportLevel: HintSupportLevel;
  shownContent: string;
  shownAt: string;
};

export type LearningEvent = {
  id: string;
  studentId: string;
  attemptId?: string;
  lessonId?: string;
  assessmentSessionId?: string;
  eventType:
    | "EXERCISE_STARTED"
    | "ANSWER_SUBMITTED"
    | "HINT_REQUESTED"
    | "EXERCISE_COMPLETED"
    | "ASSESSMENT_STARTED"
    | "ASSESSMENT_COMPLETED";
  occurredAt: string;
};

export type Assessment = {
  id: string;
  lessonId: string;
  title: string;
  description: string;
  exercises: Exercise[];
};

export type AssessmentQuestionSet = {
  version: string;
  exercises: Exercise[];
};

export type AssessmentSession = {
  id: string;
  assessmentId: string;
  studentId: string;
  skillId: string;
  startedAt: string;
  completedAt?: string;
  status: AssessmentSessionStatus;
  questionSetVersion: string;
  exerciseVersionIds: string[];
  correctCount?: number;
  totalCount: number;
  attemptNumber: number;
};

export type AssessmentSessionStart = AssessmentSession & {
  exercises: Exercise[];
  submittedExerciseIds: string[];
};

export type AssessmentResult = {
  sessionId: string;
  assessmentId: string;
  correctCount: number;
  total: number;
  countedEvidence: boolean;
  mastery: MasteryLevel;
  recommendation: string;
};

export type Mastery = {
  studentId: string;
  skillId: string;
  level: MasteryLevel;
  attemptCount: number;
  lastAssessedAt?: string;
};

export type PracticeCatalogStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export type PracticeCatalogItem = {
  lessonId: string;
  lessonCode: string;
  lessonTitle: string;
  topicId: string;
  topicName: string;
  skillCode: string;
  skillName: string;
  minutes: number;
  exerciseCount: number;
  completedCount: number;
  masteryLevel: MasteryLevel;
  status: PracticeCatalogStatus;
};
