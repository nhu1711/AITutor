import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { practiceExercises } from "../data/mockLearningData";
import { DragDropExercise, ExerciseRenderer } from "./ExerciseRenderer";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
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
