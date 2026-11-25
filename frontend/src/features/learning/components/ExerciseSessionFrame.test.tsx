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
      onGoToQuestion={goToQuestion}
      onToggleCurrentFlag={toggleFlag}
      navigation={<div>Navigation</div>}
    >
      <div>Question content</div>
    </ExerciseSessionFrame>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Câu 4" }));
  expect(goToQuestion).toHaveBeenCalledWith(3);
  expect(
    screen.getByRole("button", { name: /bỏ cờ câu này/i }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /bỏ cờ câu này/i }));
  expect(toggleFlag).toHaveBeenCalledTimes(1);
});
