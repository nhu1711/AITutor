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

function speakText(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

function instructionSteps(exercise: Exercise) {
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
      "Quan sát số em đã chạm bên dưới.",
      "Nhấn Kiểm tra khi đã đếm xong.",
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
  function speak() {
    speakText(`${exercise.instructionTts}. ${steps.join(" ")}`);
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
            <span aria-hidden="true">{item.symbol}</span>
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
      <ObjectBoard
        exercise={exercise}
        selectedIds={[]}
        onToggle={() => undefined}
      />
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
}: {
  exercise: Exercise;
  selectedIds: string[];
  onToggle: (id: string) => void;
  onCountObject?: (selectedCount: number) => void;
}) {
  return (
    <>
      <ObjectBoard
        exercise={exercise}
        selectedIds={selectedIds}
        onToggle={onToggle}
        onObjectActivated={onCountObject}
      />
      <p className="counting-status" aria-live="polite">
        Em đã chạm: {selectedIds.length} đồ vật
      </p>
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
      <span aria-hidden="true">{item.symbol}</span>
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
  return (
    <div
      ref={setNodeRef}
      className={`drop-zone ${isOver ? "is-over" : ""}`}
      aria-label={exercise.dropZoneLabel ?? "Giỏ đồ vật"}
    >
      <strong>{exercise.dropZoneLabel}</strong>
      <span aria-live="polite">
        {movedObjects.length}/{exercise.targetCount ?? exercise.objects.length}
      </span>
      <div className="basket-items" aria-label="Đồ vật trong giỏ">
        {movedObjects.map((item) => (
          <button
            className="basket-item"
            key={item.id}
            type="button"
            onClick={() => onToggle(item.id)}
            aria-label={`Lấy ${item.label} ra khỏi giỏ`}
          >
            {item.symbol}
          </button>
        ))}
      </div>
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
            {activeObject.symbol}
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
  return selectedIds.length
    ? { type: "TAP_TO_COUNT", objectIds: selectedIds }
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
  practiceProgress,
  onAssessmentAnswer,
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
  practiceProgress?: PracticeProgress;
  onAssessmentAnswer?: (answer: ExerciseAnswer) => Promise<GradeResult>;
  onGraded?: (result: GradeResult) => void;
  onRestart?: () => Promise<void>;
}) {
  const [selectedOption, setSelectedOption] = useState<string>();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [result, setResult] = useState<GradeResult>();
  const [hints, setHints] = useState<Hint[]>([]);
  const [hintError, setHintError] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRequestingHint, setIsRequestingHint] = useState(false);
  const { enabled, setEnabled, prepare, playDrop } = usePracticeSound();

  useEffect(() => {
    setSelectedOption(undefined);
    setSelectedIds([]);
    setResult(undefined);
    setHints([]);
    setHintError(undefined);
  }, [exercise.id]);

  const answer = useMemo(
    () => answerFor(exercise, selectedOption, selectedIds),
    [exercise, selectedIds, selectedOption],
  );

  function toggle(id: string) {
    setResult(undefined);
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  async function submit() {
    if (!answer || !attemptId) return;
    setIsSubmitting(true);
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
          onClick={() => void onRestart?.()}
        >
          <RotateCcw aria-hidden="true" size={18} />
          Làm lại
        </button>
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
      {!assessmentMode ? (
        <PracticeSoundToggle enabled={enabled} onChange={setEnabled} />
      ) : null}
      {exercise.type === "MULTIPLE_CHOICE" ? (
        <MultipleChoiceExercise
          exercise={exercise}
          selected={selectedOption}
          onSelect={(optionId) => {
            if (!assessmentMode) prepare();
            setSelectedOption(optionId);
          }}
        />
      ) : null}
      {exercise.type === "TAP_TO_COUNT" ? (
        <TapToCountExercise
          exercise={exercise}
          selectedIds={selectedIds}
          onToggle={toggle}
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
          disabled={assessmentMode && (Boolean(result) || assessmentSubmitted)}
          onClick={async () => {
            setSelectedOption(undefined);
            setSelectedIds([]);
            setResult(undefined);
            await onRestart?.();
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
    </section>
  );
}
