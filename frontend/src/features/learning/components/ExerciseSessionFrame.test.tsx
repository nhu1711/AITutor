import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ExerciseSessionFrame } from "./ExerciseSessionFrame";

it("offers numbered question navigation and a flag control", () => {
  const goToQuestion = vi.fn();
  const toggleFlag = vi.fn();
  render(
    <ExerciseSessionFrame
      mode="PRACTICE"
      current={2}
      total={4}
      flaggedQuestionIndexes={new Set([1])}
      completedQuestionIndexes={new Set([0, 1])}
      onGoToQuestion={goToQuestion}
      onToggleCurrentFlag={toggleFlag}
      navigation={<div>Navigation</div>}
    >
      <div>Question content</div>
    </ExerciseSessionFrame>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Câu 4" }));
  expect(screen.getByRole("button", { name: "Câu 1, đã làm" })).toHaveClass("is-completed");
  expect(screen.getByRole("button", { name: "Câu 2, đã làm, đã đánh dấu" })).toHaveAttribute("aria-current", "step");
  expect(screen.getByText("Đã làm 2/4 câu")).toBeInTheDocument();
  expect(goToQuestion).toHaveBeenCalledWith(3);
  expect(
    screen.getByRole("button", { name: /bỏ cờ câu này/i }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /bỏ cờ câu này/i }));
  expect(toggleFlag).toHaveBeenCalledTimes(1);
});
