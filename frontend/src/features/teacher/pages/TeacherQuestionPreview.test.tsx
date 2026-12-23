import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TeacherQuestionPreview } from "./TeacherQuestionPreview";

it("shows the objects and choices for a counting multiple-choice question", () => {
  const { container } = render(<TeacherQuestionPreview title="Cùng đếm quả táo" question={{ type: "MULTIPLE_CHOICE", instruction: "Có mấy quả táo?", objects: [
    { id: "1", symbol: "🍎" }, { id: "2", symbol: "🍎" }, { id: "3", symbol: "🍎" },
  ], options: [{ id: "a", label: "2" }, { id: "b", label: "3" }] }}/>);
  expect(screen.getByText("Có mấy quả táo?")).toBeInTheDocument();
  expect(container.querySelectorAll(".tc-question-object-board > span")).toHaveLength(3);
  expect(screen.getByText("2")).toBeInTheDocument();
  expect(screen.getByText("3")).toBeInTheDocument();
});
