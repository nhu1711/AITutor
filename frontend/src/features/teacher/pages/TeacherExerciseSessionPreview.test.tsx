import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TeacherExerciseSessionPreview } from "./TeacherExerciseSessionPreview";

it("uses the student question renderer and navigates without saving answers", () => {
  const makeQuestion = (id: number) => ({ id, code: `Q${id}`, title: `Sắp xếp ${id}`, versionNumber: 1, question: {
    id: `q${id}`, versionId: `v${id}`, representationId: "numbers", code: `Q${id}`, title: `Sắp xếp ${id}`,
    type: "ORDERING", difficulty: "MEDIUM", instruction: "Sắp xếp từ bé đến lớn", instructionTts: "Sắp xếp từ bé đến lớn",
    objects: [], skillId: "skill-num-16", orderingNumbers: [11, 34, 47, 20],
  } });
  render(<TeacherExerciseSessionPreview mode="ASSESSMENT" preview={{ id: 1, kind: "ASSESSMENT", title: "Kiểm tra", questions: [makeQuestion(1), makeQuestion(2)] }}/>);
  const questionPanel = screen.getByRole("main");
  const navigationPanel = screen.getByRole("complementary", { name: "Tiến độ bài làm" });
  expect(questionPanel.nextElementSibling).toBe(navigationPanel);
  expect(questionPanel.parentElement).toHaveClass("exercise-session-grid");
  expect(screen.getByRole("button", { name: "Đọc hướng dẫn" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Dừng đọc" })).toBeInTheDocument();
  expect(screen.getByText("Sắp xếp 1")).toBeInTheDocument();
  const before = screen.getByRole("button", { name: "Kéo số 11" });
  fireEvent.click(screen.getByRole("button", { name: "Đưa số 11 sang phải" }));
  expect(screen.getByRole("button", { name: "Kéo số 11" })).toBe(before);
  fireEvent.click(screen.getByRole("button", { name: "Câu 2" }));
  expect(screen.getByText("Sắp xếp 2")).toBeInTheDocument();
});
