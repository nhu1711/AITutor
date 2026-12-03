import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { practiceExercises, recognitionAssessments } from "../data/mockLearningData";
import { DragDropExercise, ExerciseRenderer } from "./ExerciseRenderer";
import { hundredPractice } from "../data/numbersToHundred";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

it("shows listening instructions without a public answer field", () => {
  const exercise = { ...hundredPractice.find((item) => item.representationId === "listening-choice")!, listeningNumber: undefined, displayedNumber: undefined };
  render(<ExerciseRenderer exercise={exercise} current={1} total={8} attemptId="practice" />);
  expect(screen.getByText("Nhấn nút đọc hướng dẫn để nghe tên số.")).toBeInTheDocument();
  expect(screen.queryByText("Chỉ từng đồ vật và đếm chậm.")).not.toBeInTheDocument();
});

it("moves a drag exercise object into and out of the basket with touch-friendly buttons", () => {
  const onToggle = vi.fn();
  render(
    <DragDropExercise
      exercise={practiceExercises[2]}
      selectedIds={[]}
      onToggle={onToggle}
    />,
  );

  fireEvent.click(screen.getAllByRole("button", { name: /kéo quả bóng/i })[0]);
  expect(onToggle).toHaveBeenCalledTimes(1);
});

it("lets a learner tap objects and choose a count without showing a running total", () => {
  render(<ExerciseRenderer exercise={practiceExercises[1]} current={1} total={1} attemptId="attempt" />);
  expect(screen.queryByText(/Em đã chạm:/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Kiểm tra" })).toBeDisabled();
  fireEvent.click(screen.getAllByRole("button", { name: /Chọn ngôi sao/ })[0]);
  fireEvent.click(screen.getByRole("button", { name: "4" }));
  expect(screen.getByRole("button", { name: "Kiểm tra" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "4" })).toHaveAttribute("aria-pressed", "true");
});

it("shows clear step-by-step instructions and sound controls only in practice", () => {
  const { rerender } = render(
    <ExerciseRenderer
      exercise={practiceExercises[1]}
      current={1}
      total={7}
      attemptId="attempt-practice"
    />,
  );

  expect(
    screen.getByText("Chạm từng đồ vật đúng một lần."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Tắt âm thanh luyện tập" }),
  ).toBeInTheDocument();

  rerender(
    <ExerciseRenderer
      exercise={practiceExercises[1]}
      current={1}
      total={5}
      attemptId="attempt-assessment"
      assessmentMode
    />,
  );
  expect(
    screen.queryByRole("button", { name: /âm thanh luyện tập/i }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Xin gợi ý" }),
  ).not.toBeInTheDocument();
});

it("does not reveal correctness while an assessment answer is being saved", async () => {
  const onAssessmentAnswer = vi.fn().mockResolvedValue({
    attemptId: "assessment-attempt-1",
    correct: true,
    feedback: "Chính xác!",
  });
  render(
    <ExerciseRenderer
      exercise={practiceExercises[0]}
      current={1}
      total={5}
      attemptId="assessment-attempt-1"
      assessmentMode
      onAssessmentAnswer={onAssessmentAnswer}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "3" }));
  fireEvent.click(screen.getByRole("button", { name: "Lưu câu trả lời" }));
  await waitFor(() => expect(onAssessmentAnswer).toHaveBeenCalledTimes(1));
  expect(screen.queryByText("Con làm tốt lắm!")).not.toBeInTheDocument();
  expect(screen.queryByText(/chưa đúng/i)).not.toBeInTheDocument();
});

it("restores a saved assessment answer and allows changing it", () => {
  const onAssessmentDirty = vi.fn();
  render(
    <ExerciseRenderer
      exercise={practiceExercises[0]}
      current={1}
      total={1}
      attemptId="attempt-assessment"
      assessmentMode
      initialAnswer={{ type: "MULTIPLE_CHOICE", optionId: "three" }}
      onAssessmentDirty={onAssessmentDirty}
    />,
  );
  expect(screen.getByRole("button", { name: "3" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  expect(screen.getByRole("button", { name: "2" })).toHaveAttribute("aria-pressed", "true");
  expect(onAssessmentDirty).toHaveBeenCalled();
});

it("uses number-reading guidance without speaking the target number", () => {
  const exercise = {
    ...practiceExercises[0],
    id: "speech-test",
    type: "SPEAK_NUMBER" as const,
    displayedNumber: 8,
    instruction: "Nhìn chữ số rồi đọc vào micro nhé.",
    instructionTts: "Nhìn chữ số rồi đọc vào micro nhé.",
  };
  render(
    <ExerciseRenderer
      exercise={exercise}
      current={1}
      total={1}
      attemptId="attempt"
      assessmentMode
    />,
  );
  expect(screen.getByText("Nhìn chữ số trên màn hình.")).toBeInTheDocument();
  expect(
    screen.queryByText("Chỉ từng đồ vật và đếm chậm."),
  ).not.toBeInTheDocument();
});

it("speaks general instructions without revealing the reading assessment target", () => {
  const spoken: string[] = [];
  class FakeUtterance {
    lang = "";
    voice = null;
    constructor(public text: string) {}
  }
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", {
    cancel: vi.fn(),
    getVoices: () => [],
    speak: (utterance: FakeUtterance) => spoken.push(utterance.text),
  });
  try {
    const exercise = {
      ...recognitionAssessments.find((item) => item.lessonId === "lesson-num-read")!.exercises[8],
      instructionTts: "Em hãy đọc số tám.",
    };
    render(<ExerciseRenderer exercise={exercise} current={4} total={5} attemptId="speech-attempt" assessmentMode />);
    fireEvent.click(screen.getByRole("button", { name: "Đọc hướng dẫn" }));
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).not.toMatch(/(?:8|tám)/i);
    expect(spoken[0]).toContain("Nhìn chữ số");
  } finally {
    cleanup();
    vi.unstubAllGlobals();
  }
});
