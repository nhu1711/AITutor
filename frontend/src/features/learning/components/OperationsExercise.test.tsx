import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { operationsPractice } from "../data/operationsData";
import { initialOperationsAnswer, OperationsExercise } from "./OperationsExercise";
import { ExerciseRenderer } from "./ExerciseRenderer";
import type { Exercise } from "../../../types/learning";

function renderExercise(exercise: Exercise) { function Wrapper() { const [answer, setAnswer] = useState(() => initialOperationsAnswer(exercise)); return <OperationsExercise exercise={exercise} answer={answer} onChange={setAnswer} />; } return render(<Wrapper />); }
afterEach(cleanup);
describe("Thao tác cộng trừ", () => {
  it("chuyển đồ vật vào nhóm và có thể đưa trở lại", () => {
    renderExercise(operationsPractice.find((item) => item.id === "ops01-p1")!);
    expect(screen.getAllByRole("button", { name: "Chuyển con chim" })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: "Chuyển con chim" })[0]);
    expect(screen.getAllByRole("button", { name: "Chuyển con chim" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Đưa con chim trở lại" }));
    expect(screen.getAllByRole("button", { name: "Chuyển con chim" })).toHaveLength(2);
  });
  it("lưu đáp án đánh giá mà không hiện gợi ý hay chấm ngay", async () => {
    const exercise = operationsPractice.find((item) => item.id === "ops09-p2")!;
    const save = vi.fn().mockResolvedValue({ saved: true });
    render(<ExerciseRenderer exercise={exercise} current={1} total={5} attemptId="assessment-attempt" assessmentMode onAssessmentAnswer={save} />);
    fireEvent.click(screen.getByRole("button", { name: exercise.options![0].label }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu câu trả lời" }));
    expect(await screen.findByRole("button", { name: "Lưu câu trả lời" })).toBeInTheDocument();
    expect(save).toHaveBeenCalledOnce();
    expect(screen.queryByText(/Chính xác/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Xin gợi ý/ })).not.toBeInTheDocument();
  });
  it("chọn từng nhóm và điền tổng trong khung mười", () => {
    renderExercise(operationsPractice.find((item) => item.id === "ops05-p2")!);
    fireEvent.click(screen.getByRole("button", { name: "Ô 1: trống" }));
    fireEvent.click(screen.getByRole("button", { name: "Nhóm thêm" }));
    fireEvent.click(screen.getByRole("button", { name: "Ô 2: trống" }));
    expect(screen.getByRole("button", { name: "Ô 1: nhóm đầu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ô 2: nhóm thêm" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Có tất cả / còn lại bao nhiêu?"), { target: { value: "7" } });
    expect(screen.getByLabelText("Có tất cả / còn lại bao nhiêu?")).toHaveValue(7);
  });
  it("nhảy tia số theo từng bước và dừng ở số bước yêu cầu", () => {
    renderExercise(operationsPractice.find((item) => item.id === "ops07-p3")!);
    const button = screen.getByRole("button", { name: "Nhảy tiến một bước" });
    for (let i = 0; i < 5; i += 1) fireEvent.click(button);
    expect(button).toBeDisabled();
    expect(screen.getByText("Đã nhảy 5 bước")).toBeInTheDocument();
  });
});
