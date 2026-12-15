import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useEffect, useMemo, useState } from "react";
import { HelpCircle, RotateCcw, Volume2 } from "lucide-react";
import type {
  Exercise,
  ExerciseAnswer,
  GradeResult,
  Hint,
  PracticeProgress,
} from "../../../types/learning";
import { learningApi } from "../api/learningApi";
import { celebrationConfig } from "../config/celebrationConfig";
import { usePracticeSound } from "../hooks/usePracticeSound";
import { CelebrationEffect } from "./CelebrationEffect";
import { PracticeSoundToggle } from "./PracticeSoundToggle";
import { SpeakNumberExercise } from "./SpeakNumberExercise";
import { WriteNumberExercise } from "./WriteNumberExercise";
import { FillBlankExercise, OrderingExercise } from "./NumberSequenceExercises";
import { MatchingExercise, SortingExercise } from "./CardInteractions";
import { PlaceValueExercise } from "./PlaceValueExercise";
import { CompareExercise } from "./CompareExercise";
import { OperationsExercise, initialOperationsAnswer } from "./OperationsExercise";
import { MathObjectArtwork } from "./MathObjectArtwork";
import {
  hasVietnameseVoice,
  speakVietnamese,
  stopVietnameseSpeech,
} from "../recognition/vietnameseTts";

function speakText(text: string) {
  speakVietnamese(text);
}

function instructionSteps(exercise: Exercise) {
  if (exercise.type === "OPS_ACTIVITY") return ["Quan sát và làm theo yêu cầu.", "Chọn hoặc điền kết quả rồi nhấn Kiểm tra."];
  if (exercise.type === "FILL_BLANK" && !exercise.numberSequence) return ["Quan sát hoặc nghe yêu cầu.", "Điền số rồi nhấn Kiểm tra."];
  if (exercise.comparisonNumbers) return ["Quan sát hai số.", "Chọn dấu phù hợp rồi nhấn Kiểm tra."];
  if (exercise.listeningNumber !== undefined || exercise.representationId === "listening-choice") return ["Nhấn nút đọc hướng dẫn để nghe tên số.", "Chọn thẻ số rồi nhấn Kiểm tra."];
  if (exercise.type === "PLACE_VALUE") return exercise.placeValueMode === "BUILD" ? ["Chạm hoặc kéo bó chục và que đơn vị vào đúng vùng.", "Đếm lại từng nhóm rồi nhấn Kiểm tra."] : ["Nhìn chữ số hàng chục và hàng đơn vị.", "Điền cả hai ô rồi nhấn Kiểm tra."];
  if (exercise.type === "SORTING") return ["Quan sát từng thẻ.", "Chọn nhóm phù hợp cho từng thẻ rồi nhấn Kiểm tra."];
  if (exercise.type === "MATCHING") return ["Chọn hoặc kéo để nối từng cặp thẻ.", "Nối hết các cặp rồi nhấn Kiểm tra."];
  if (exercise.type === "FILL_BLANK") return ["Quan sát các số trong dãy.", "Điền số còn thiếu rồi nhấn Kiểm tra."];
  if (exercise.type === "ORDERING") return ["Dùng mũi tên để đổi chỗ các số.", "Kiểm tra lại thứ tự rồi nhấn Kiểm tra."];
  if (exercise.type === "SPEAK_NUMBER") {
    return [
      "Nhìn chữ số trên màn hình.",
      "Nhấn micro và đọc rõ một số.",
      "Kiểm tra lời hệ thống nghe được rồi nhấn Kiểm tra.",
    ];
  }
  if (exercise.type === "WRITE_NUMBER") {
    return [
      "Viết chữ số vào ô bằng chuột hoặc ngón tay.",
      "Nhấn Nhận diện để xem kết quả.",
      "Nếu chưa rõ, hãy xóa và viết lại.",
    ];
  }
  if (exercise.type === "DRAG_DROP") {
    return [
      "Giữ một đồ vật rồi kéo vào giỏ.",
      `Lặp lại đến khi giỏ có ${exercise.targetCount ?? exercise.objects.length} đồ vật.`,
      "Nhấn Kiểm tra khi em sẵn sàng.",
    ];
  }
  if (exercise.type === "TAP_TO_COUNT") {
    return [
      "Chạm từng đồ vật đúng một lần.",
      "Chọn số lượng em vừa đếm.",
      "Nhấn Kiểm tra khi em sẵn sàng.",
    ];
  }
  return [
    "Chỉ từng đồ vật và đếm chậm.",
    "Nhớ số cuối cùng em vừa đếm.",
    "Chọn con số phù hợp rồi nhấn Kiểm tra.",
  ];
}

export function ExerciseInstruction({ exercise }: { exercise: Exercise }) {
  const steps = instructionSteps(exercise);
  const [speechNotice, setSpeechNotice] = useState("");
  function speak() {
    const instruction = exercise.type === "SPEAK_NUMBER"
      ? "Nhìn chữ số rồi đọc vào micro nhé."
      : exercise.instructionTts;
    const supported = speakVietnamese(`${instruction}. ${steps.join(" ")}`);
    setSpeechNotice(!supported ? "Thiết bị chưa hỗ trợ đọc thành tiếng. Em có thể đọc hướng dẫn trên màn hình." : !hasVietnameseVoice() ? "Thiết bị chưa có giọng tiếng Việt; em có thể đọc hướng dẫn trên màn hình." : "");
  }

  return (
    <div className="exercise-instruction">
      <div>
        <p>{exercise.instruction}</p>
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <button
        className="icon-button"
        type="button"
        onClick={speak}
        aria-label="Đọc hướng dẫn"
      >
        <Volume2 aria-hidden="true" size={20} />
      </button>
      <button
        className="button secondary"
        type="button"
        onClick={stopVietnameseSpeech}
      >
        Dừng đọc
      </button>
      {speechNotice ? <p role="status">{speechNotice}</p> : null}
    </div>
  );
}

export function ExerciseProgress({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  return (
    <div
      className="exercise-progress"
      aria-label={`Câu ${current} trên ${total}`}
    >
      <span>
        Câu {current}/{total}
      </span>
      <div aria-hidden="true">
        <i style={{ width: `${(current / total) * 100}%` }} />
      </div>
    </div>
  );
}

export function ExerciseFeedback({ result }: { result: GradeResult }) {
  return (
    <p
      className={`exercise-feedback ${result.correct ? "is-correct" : "is-incorrect"}`}
      role="status"
    >
      <strong>
        {result.correct ? "Con làm tốt lắm!" : "Mình thử lại nhé!"}
      </strong>{" "}
      {result.feedback}
    </p>
  );
}

function ObjectBoard({
  exercise,
  selectedIds,
  onToggle,
  draggable = false,
  onDragStart,
  onObjectActivated,
}: {
  exercise: Exercise;
  selectedIds: string[];
  onToggle: (id: string) => void;
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onObjectActivated?: (selectedCount: number) => void;
}) {
  return (
    <div className="exercise-object-board" aria-label="Các đồ vật cần đếm">
      {exercise.objects.map((item) => {
        const selected = selectedIds.includes(item.id);
        return (
          <button
            className={`counting-object ${selected ? "is-selected" : ""}`}
            key={item.id}
            type="button"
            draggable={draggable}
            onDragStart={() => onDragStart?.(item.id)}
            onClick={() => {
              onToggle(item.id);
              if (!selected) onObjectActivated?.(selectedIds.length + 1);
            }}
            aria-pressed={selected}
            aria-label={`${selected ? "Bỏ chọn" : "Chọn"} ${item.label}`}
          >
            <MathObjectArtwork symbol={item.symbol} />
          </button>
        );
      })}
    </div>
  );
}

export function MultipleChoiceExercise({
  exercise,
  selected,
  onSelect,
}: {
  exercise: Exercise;
  selected?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {exercise.comparisonNumbers ? <div className="number-sequence" aria-label="Hai số cần so sánh"><span className="number-sequence-card">{exercise.comparisonNumbers[0]}</span><span aria-hidden="true">?</span><span className="number-sequence-card">{exercise.comparisonNumbers[1]}</span></div> : exercise.objects.length ? <ObjectBoard
        exercise={exercise}
        selectedIds={[]}
        onToggle={() => undefined}
      /> : null}
      <div className="choice-list" aria-label="Các đáp án">
        {exercise.options?.map((option) => (
          <button
            className={`choice-button ${selected === option.id ? "is-selected" : ""}`}
            key={option.id}
            type="button"
            aria-pressed={selected === option.id}
            onClick={() => onSelect(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

export function TapToCountExercise({
  exercise,
  selectedIds,
  onToggle,
  onCountObject,
  selectedOption,
  onSelectOption,
}: {
  exercise: Exercise;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCountObject?: (selectedCount: number) => void;
  selectedOption?: string;
  onSelectOption: (id: string) => void;
}) {
  return (
    <>
      <ObjectBoard
        exercise={exercise}
        selectedIds={selectedIds}
        onToggle={onToggle}
        onObjectActivated={onCountObject}
      />
      <div className="choice-list" aria-label="Các đáp án">
        {exercise.options?.map((option) => (
          <button
            className={`choice-button ${selectedOption === option.id ? "is-selected" : ""}`}
            key={option.id}
            type="button"
            aria-pressed={selectedOption === option.id}
            onClick={() => onSelectOption(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </>
  );
}

function DraggableObject({
  item,
  onMoveToBasket,
}: {
  item: Exercise["objects"][number];
  onMoveToBasket: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: item.id });
  return (
    <button
      ref={setNodeRef}
      className={`counting-object draggable-object ${isDragging ? "is-dragging" : ""}`}
      style={
        transform
          ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
          : undefined
      }
      type="button"
      aria-label={`Kéo ${item.label} vào giỏ`}
      onClick={onMoveToBasket}
      {...attributes}
      {...listeners}
    >
      <MathObjectArtwork symbol={item.symbol} />
    </button>
  );
}

function BasketDropZone({
  exercise,
  selectedIds,
  onToggle,
}: {
  exercise: Exercise;
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: "exercise-basket" });
  const movedObjects = exercise.objects.filter((item) =>
    selectedIds.includes(item.id),
  );
  const isTenGroup = exercise.skillId === "skill-num-08";
  return (
    <div
      ref={setNodeRef}
      className={`drop-zone ${isOver ? "is-over" : ""} ${isTenGroup ? "ten-group-zone" : ""}`}
      aria-label={exercise.dropZoneLabel ?? "Giỏ đồ vật"}
    >
      <strong>{exercise.dropZoneLabel}</strong>
      <span aria-live="polite">
        {movedObjects.length}/{exercise.targetCount ?? exercise.objects.length}
      </span>
      <div className="basket-items" aria-label="Đồ vật trong giỏ">
        {isTenGroup ? Array.from({ length: exercise.targetCount ?? 10 }, (_, index) => {
          const item = movedObjects[index];
          return item ? (
          <button
            className="basket-item"
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            aria-label={`Lấy ${item.label} ra khỏi giỏ`}
          >
            <MathObjectArtwork symbol={item.symbol} className="math-object-art is-basket" />
          </button>
          ) : <span className="ten-slot" key={`slot-${index}`} aria-hidden="true">{index + 1}</span>;
        }) : movedObjects.map((item) => (
          <button className="basket-item" key={item.id} type="button" onClick={() => onToggle(item.id)} aria-label={`Lấy ${item.label} ra khỏi giỏ`}><MathObjectArtwork symbol={item.symbol} className="math-object-art is-basket" /></button>
        ))}
      </div>
      {isTenGroup && movedObjects.length === (exercise.targetCount ?? 10) ? <p className="ten-group-ready" role="status">Đủ 1 chục — nhấn Kiểm tra để xác nhận!</p> : null}
    </div>
  );
}

export function DragDropExercise({
  exercise,
  selectedIds,
  onToggle,
  onDropObject,
}: {
  exercise: Exercise;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onDropObject?: () => void;
}) {
  const [draggedId, setDraggedId] = useState<string>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  );

  function moveToBasket(id: string) {
    if (selectedIds.includes(id)) return;
    onToggle(id);
    onDropObject?.();
  }

  function handleDragStart(event: DragStartEvent) {
    setDraggedId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    if (event.over?.id === "exercise-basket") {
      moveToBasket(String(event.active.id));
    }
    setDraggedId(undefined);
  }

  const activeObject = exercise.objects.find((item) => item.id === draggedId);
  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDraggedId(undefined)}
    >
      <div className="drag-drop-exercise">
        <div
          className="exercise-object-board"
          aria-label="Đồ vật để kéo vào giỏ"
        >
          {exercise.objects
            .filter((item) => !selectedIds.includes(item.id))
            .map((item) => (
              <DraggableObject
                item={item}
                key={item.id}
                onMoveToBasket={() => moveToBasket(item.id)}
              />
            ))}
        </div>
        <BasketDropZone
          exercise={exercise}
          selectedIds={selectedIds}
          onToggle={onToggle}
        />
      </div>
      <DragOverlay dropAnimation={null}>
        {activeObject ? (
          <div className="drag-overlay-object" aria-hidden="true">
            <MathObjectArtwork symbol={activeObject.symbol} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function answerFor(
  exercise: Exercise,
  selectedOption: string | undefined,
  selectedIds: string[],
): ExerciseAnswer | null {
  if (exercise.type === "MULTIPLE_CHOICE") {
    return selectedOption
      ? { type: "MULTIPLE_CHOICE", optionId: selectedOption }
      : null;
  }
  if (exercise.type === "DRAG_DROP") {
    return selectedIds.length
      ? { type: "DRAG_DROP", itemIds: selectedIds }
      : null;
  }
  return selectedIds.length && selectedOption
    ? { type: "TAP_TO_COUNT", objectIds: selectedIds, optionId: selectedOption }
    : null;
}

export function ExerciseRenderer({
  exercise,
  current,
  total,
  showProgress = true,
  attemptId,
  assessmentMode = false,
  assessmentSubmitted = false,
  initialAnswer,
  draftSaved = false,
  practiceProgress,
  onAssessmentAnswer,
  onAssessmentDirty,
  onGraded,
  onRestart,
}: {
  exercise: Exercise;
  current: number;
  total: number;
  showProgress?: boolean;
  attemptId?: string;
  assessmentMode?: boolean;
  assessmentSubmitted?: boolean;
  initialAnswer?: ExerciseAnswer;
  draftSaved?: boolean;
  practiceProgress?: PracticeProgress;
  onAssessmentAnswer?: (answer: ExerciseAnswer) => Promise<unknown>;
  onAssessmentDirty?: () => void;
  onGraded?: (result: GradeResult) => void;
  onRestart?: () => Promise<void>;
}) {
  const [selectedOption, setSelectedOption] = useState<string>();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [transcript, setTranscript] = useState<string>();
  const [writtenValue, setWrittenValue] = useState<string>();
  const [blankValue, setBlankValue] = useState("");
  const [orderedNumbers, setOrderedNumbers] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<Array<{ leftId: string; rightId: string }>>([]);
  const [sortingValues, setSortingValues] = useState<Record<string, string>>({});
  const [placeValue, setPlaceValue] = useState({ tens: -1, units: -1 });
  const [operationsAnswer, setOperationsAnswer] = useState(() => initialOperationsAnswer(exercise));
  const [result, setResult] = useState<GradeResult>();
  const [hints, setHints] = useState<Hint[]>([]);
  const [hintError, setHintError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [isRequestingHint, setIsRequestingHint] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string>();
  const { enabled, setEnabled, prepare, playDrop, playListeningCue } = usePracticeSound();

  useEffect(() => () => stopVietnameseSpeech(), []);

  useEffect(() => {
    setSelectedOption(initialAnswer?.type === "MULTIPLE_CHOICE" || initialAnswer?.type === "TAP_TO_COUNT" ? initialAnswer.optionId : undefined);
    setSelectedIds(initialAnswer?.type === "TAP_TO_COUNT" ? initialAnswer.objectIds : initialAnswer?.type === "DRAG_DROP" ? initialAnswer.itemIds : []);
    setTranscript(initialAnswer?.type === "SPEAK_NUMBER" ? initialAnswer.transcript : undefined);
    setWrittenValue(initialAnswer?.type === "WRITE_NUMBER" ? initialAnswer.recognizedValue : undefined);
    setBlankValue(initialAnswer?.type === "FILL_BLANK" ? String(initialAnswer.value) : "");
    setOrderedNumbers(initialAnswer?.type === "ORDERING" ? initialAnswer.numbers : exercise.orderingNumbers ?? []);
    setMatchedPairs(initialAnswer?.type === "MATCHING" ? initialAnswer.pairs : []);
    setSortingValues(initialAnswer?.type === "SORTING" ? initialAnswer.categoryByObjectId : {});
    setPlaceValue(initialAnswer?.type === "PLACE_VALUE" ? { tens: initialAnswer.tens, units: initialAnswer.units } : exercise.placeValueMode === "BUILD" ? { tens: 0, units: 0 } : { tens: -1, units: -1 });
    setOperationsAnswer(initialAnswer?.type === "OPS_ACTIVITY" ? initialAnswer : initialOperationsAnswer(exercise));
    setResult(undefined);
    setHints([]);
    setHintError(undefined);
    setSubmitError(undefined);
    setRestartError(undefined);
  }, [exercise, initialAnswer]);

  async function restart() {
    setRestartError(undefined);
    setIsRestarting(true);
    try {
      await onRestart?.();
      return true;
    } catch (error) {
      setRestartError(error instanceof Error ? error.message : "Không thể mở lại câu hỏi. Em hãy thử lại nhé.");
      return false;
    } finally {
      setIsRestarting(false);
    }
  }

  const answer = useMemo(
    () =>
      exercise.type === "SPEAK_NUMBER"
        ? transcript
          ? { type: "SPEAK_NUMBER" as const, transcript }
          : null
        : exercise.type === "WRITE_NUMBER"
          ? writtenValue
            ? { type: "WRITE_NUMBER" as const, recognizedValue: writtenValue }
            : null
          : exercise.type === "FILL_BLANK"
            ? /^(?:[0-9]|[1-9][0-9]|100)$/.test(blankValue) && Number(blankValue) <= (Number(exercise.skillId.slice(-2)) >= 11 ? 100 : exercise.skillId === "skill-num-04" ? 10 : 20) ? { type: "FILL_BLANK" as const, value: Number(blankValue) } : null
            : exercise.type === "ORDERING"
              ? orderedNumbers.length ? { type: "ORDERING" as const, numbers: orderedNumbers } : null
              : exercise.type === "MATCHING"
                ? matchedPairs.length === (exercise.matchingLeftCards?.length ?? exercise.matchingPairs?.length ?? 0) ? { type: "MATCHING" as const, pairs: matchedPairs } : null
                : exercise.type === "SORTING"
                  ? Object.keys(sortingValues).length === exercise.objects.length ? { type: "SORTING" as const, categoryByObjectId: sortingValues } : null
                : exercise.type === "PLACE_VALUE"
                  ? placeValue.tens >= 0 && placeValue.units >= 0 ? { type: "PLACE_VALUE" as const, ...placeValue } : null
                : exercise.type === "OPS_ACTIVITY"
                  ? operationsAnswer.value !== null ? operationsAnswer : null
              : answerFor(exercise, selectedOption, selectedIds),
    [exercise, selectedIds, selectedOption, transcript, writtenValue, blankValue, orderedNumbers, matchedPairs, sortingValues, placeValue, operationsAnswer],
  );

  function toggle(id: string) {
    if (assessmentMode) onAssessmentDirty?.();
    setResult(undefined);
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  async function submit() {
    if (!answer || !attemptId) return;
    setIsSubmitting(true);
    setSubmitError(undefined);
    try {
      if (assessmentMode) {
        await onAssessmentAnswer?.(answer);
        return;
      }
      const graded = await learningApi.submitPracticeRun(attemptId, answer);
      setResult(graded);
      onGraded?.(graded);
      if (enabled) {
        speakText(graded.correct ? "Chính xác." : "Sai rồi, em thử lại nhé.");
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Không thể gửi câu trả lời. Em hãy thử lại nhé.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function requestHint() {
    if (!attemptId) return;
    setIsRequestingHint(true);
    setHintError(undefined);
    try {
      const hint = await learningApi.getNextPracticeHint(attemptId);
      setHints((currentHints) => [...currentHints, hint]);
    } catch (error) {
      setHintError(
        error instanceof Error ? error.message : "Không thể lấy gợi ý.",
      );
    } finally {
      setIsRequestingHint(false);
    }
  }

  if (assessmentMode && assessmentSubmitted) {
    return (
      <section
        className="exercise-card"
        aria-labelledby={`${exercise.id}-title`}
      >
        <p className="exercise-question-label">Câu {current}</p>
        <h1 id={`${exercise.id}-title`}>{exercise.title}</h1>
        <ExerciseInstruction exercise={exercise} />
        <p className="counting-status" role="status">
          Đã lưu câu trả lời. Em có thể chuyển sang câu khác.
        </p>
      </section>
    );
  }

  if (!assessmentMode && practiceProgress && !attemptId) {
    return (
      <section
        className="exercise-card"
        aria-labelledby={`${exercise.id}-title`}
      >
        <p className="exercise-question-label">Câu {current}</p>
        <h1 id={`${exercise.id}-title`}>{exercise.title}</h1>
        <p className="counting-status" role="status">
          {practiceProgress.latestCorrect
            ? "Lần gần nhất em đã làm đúng câu này."
            : "Đây là kết quả lần luyện gần nhất của em."}
        </p>
        <button
          className="button"
          type="button"
          disabled={isRestarting}
          onClick={() => void restart()}
        >
          <RotateCcw aria-hidden="true" size={18} />
          {isRestarting ? "Đang mở..." : "Làm lại"}
        </button>
        {restartError ? <p role="alert">{restartError}</p> : null}
      </section>
    );
  }

  return (
    <section className="exercise-card" aria-labelledby={`${exercise.id}-title`}>
      {showProgress ? (
        <ExerciseProgress current={current} total={total} />
      ) : null}
      <p className="exercise-question-label">Câu {current}</p>
      <p className="exercise-difficulty">
        {exercise.difficulty === "EASY"
          ? "Dễ"
          : exercise.difficulty === "MEDIUM"
            ? "Vừa"
            : "Thử thách"}
      </p>
      <h1 id={`${exercise.id}-title`}>{exercise.title}</h1>
      <ExerciseInstruction exercise={exercise} />
      {assessmentMode && draftSaved ? (
        <p className="counting-status" role="status">
          Đã lưu tạm. Em có thể thay đổi rồi lưu lại.
        </p>
      ) : null}
      {!assessmentMode ? (
        <PracticeSoundToggle enabled={enabled} onChange={setEnabled} />
      ) : null}
      {exercise.type === "SPEAK_NUMBER" &&
      exercise.displayedNumber !== undefined ? (
        <SpeakNumberExercise
          key={`${exercise.id}-${attemptId ?? "pending"}`}
          number={exercise.displayedNumber}
          onRecognized={(value) => {
            if (assessmentMode) onAssessmentDirty?.();
            setTranscript(value);
          }}
          onPrepareSound={prepare}
          onListeningChange={(listening) => playListeningCue(listening ? "start" : "end")}
        />
      ) : null}
      {exercise.type === "WRITE_NUMBER" &&
      exercise.displayedNumber !== undefined ? (
        <WriteNumberExercise
          key={`${exercise.id}-${attemptId ?? "pending"}`}
          number={exercise.displayedNumber}
          onRecognized={(value) => {
            if (assessmentMode) onAssessmentDirty?.();
            setWrittenValue(value);
          }}
        />
      ) : null}
      {exercise.type === "FILL_BLANK" ? (
        <FillBlankExercise exercise={exercise} value={blankValue} onChange={(value) => {
          if (assessmentMode) onAssessmentDirty?.();
          setBlankValue(value);
        }} />
      ) : null}
      {exercise.type === "ORDERING" ? (
        <OrderingExercise numbers={orderedNumbers} onChange={(numbers) => {
          if (assessmentMode) onAssessmentDirty?.();
          setOrderedNumbers(numbers);
        }} />
      ) : null}
      {exercise.type === "MATCHING" ? <MatchingExercise exercise={exercise} pairs={matchedPairs} onChange={(pairs) => { if (assessmentMode) onAssessmentDirty?.(); setMatchedPairs(pairs); }} /> : null}
      {exercise.type === "SORTING" ? <SortingExercise exercise={exercise} values={sortingValues} onChange={(values) => { if (assessmentMode) onAssessmentDirty?.(); setSortingValues(values); }} /> : null}
      {exercise.type === "PLACE_VALUE" ? <PlaceValueExercise exercise={exercise} value={placeValue} onChange={(value) => { if (assessmentMode) onAssessmentDirty?.(); setPlaceValue(value); }} /> : null}
      {exercise.type === "OPS_ACTIVITY" ? <OperationsExercise exercise={exercise} answer={operationsAnswer} onChange={(value) => { if (assessmentMode) onAssessmentDirty?.(); setOperationsAnswer(value); }} /> : null}
      {exercise.type === "MULTIPLE_CHOICE" && exercise.comparisonMode === "DRAG_SIGN" ? <CompareExercise exercise={exercise} selected={selectedOption} onSelect={(optionId) => { if (assessmentMode) onAssessmentDirty?.(); setSelectedOption(optionId); }} /> : null}
      {exercise.type === "MULTIPLE_CHOICE" && exercise.comparisonMode !== "DRAG_SIGN" ? (
        <MultipleChoiceExercise
          exercise={exercise}
          selected={selectedOption}
          onSelect={(optionId) => {
            if (!assessmentMode) prepare();
            if (assessmentMode) onAssessmentDirty?.();
            setSelectedOption(optionId);
          }}
        />
      ) : null}
      {exercise.type === "TAP_TO_COUNT" ? (
        <TapToCountExercise
          exercise={exercise}
          selectedIds={selectedIds}
          onToggle={toggle}
          selectedOption={selectedOption}
          onSelectOption={(optionId) => {
            if (assessmentMode) onAssessmentDirty?.();
            setSelectedOption(optionId);
          }}
          onCountObject={(selectedCount) => {
            if (assessmentMode || !enabled) return;
            speakText(String(selectedCount));
          }}
        />
      ) : null}
      {exercise.type === "DRAG_DROP" ? (
        <DragDropExercise
          exercise={exercise}
          selectedIds={selectedIds}
          onToggle={toggle}
          onDropObject={assessmentMode ? undefined : playDrop}
        />
      ) : null}
      {!assessmentMode ? (
        <div className="hint-panel">
          <button
            className="button secondary"
            type="button"
            onClick={requestHint}
            disabled={isRequestingHint}
          >
            <HelpCircle aria-hidden="true" size={18} />
            {isRequestingHint ? "Đang lấy gợi ý..." : "Xin gợi ý"}
          </button>
          {hints.map((hint) => (
            <div className="hint-message" key={hint.id}>
              <p>
                <strong>Gợi ý {hint.sequenceNumber}:</strong> {hint.text}
              </p>
              <button
                className="icon-button"
                type="button"
                onClick={() => speakText(hint.text)}
                aria-label={`Đọc gợi ý ${hint.sequenceNumber}`}
              >
                <Volume2 aria-hidden="true" size={18} />
              </button>
            </div>
          ))}
          {hintError ? <p role="status">{hintError}</p> : null}
        </div>
      ) : null}
      {result ? <ExerciseFeedback result={result} /> : null}
      <CelebrationEffect
        event={result?.correct ? "CORRECT" : null}
        eventKey={result?.correct ? result.attemptId : undefined}
        config={celebrationConfig}
      />
      <div className="exercise-actions">
        <button
          className="button secondary"
          type="button"
          disabled={isRestarting || (assessmentMode && (Boolean(result) || assessmentSubmitted))}
          onClick={async () => {
            if (assessmentMode) onAssessmentDirty?.();
            if (!await restart()) return;
            setSelectedOption(undefined);
            setSelectedIds([]);
            setTranscript(undefined);
            setWrittenValue(undefined);
            setBlankValue("");
            setOrderedNumbers(exercise.orderingNumbers ?? []);
            setMatchedPairs([]);
            setSortingValues({});
            setPlaceValue(exercise.placeValueMode === "BUILD" ? { tens: 0, units: 0 } : { tens: -1, units: -1 });
            setOperationsAnswer(initialOperationsAnswer(exercise));
            setResult(undefined);
          }}
        >
          <RotateCcw aria-hidden="true" size={18} />
          Làm lại
        </button>
        <button
          className="button"
          type="button"
          onClick={submit}
          disabled={
            !answer ||
            !attemptId ||
            isSubmitting ||
            Boolean(result) ||
            (assessmentMode && assessmentSubmitted)
          }
        >
          {assessmentMode
            ? "Lưu câu trả lời"
            : isSubmitting
              ? "Đang kiểm tra..."
              : "Kiểm tra"}
        </button>
      </div>
      {submitError ? <p role="alert">{submitError}</p> : null}
      {restartError ? <p role="alert">{restartError}</p> : null}
    </section>
  );
}
