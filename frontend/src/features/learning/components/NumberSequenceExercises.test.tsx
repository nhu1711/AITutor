import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { sequencingPractice } from "../data/numberSequencingData";
import { ExerciseRenderer } from "./ExerciseRenderer";
import { NumberLine, OrderingExercise } from "./NumberSequenceExercises";

it("shows the complete number line", () => {
  render(<NumberLine />);
  expect(screen.getByLabelText("Tia số từ 0 đến 10")).toHaveTextContent("012345678910");
});

it("requires a number in range before submitting", () => {
  render(<ExerciseRenderer exercise={sequencingPractice[0]} current={1} total={8} attemptId="attempt" />);
  const check = screen.getByRole("button", { name: "Kiểm tra" });
  expect(check).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Số còn thiếu"), { target: { value: "11" } });
  expect(check).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Số còn thiếu"), { target: { value: "5" } });
  expect(check).toBeEnabled();
});

it("moves a number using the accessible arrow buttons", () => {
  const onChange = vi.fn();
  render(<OrderingExercise numbers={[3, 6, 4, 5]} onChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Đưa số 6 sang phải" }));
  expect(onChange).toHaveBeenCalledWith([3, 4, 6, 5]);
});
