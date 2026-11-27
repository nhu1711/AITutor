import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { hundredPractice } from "../data/numbersToHundred";
import { CompareExercise } from "./CompareExercise";
import { FillBlankExercise } from "./NumberSequenceExercises";

describe("Bài tập đến 100", () => {
  it("hiển thị mười bó và cho phép điền 100", () => {
    const exercise = hundredPractice.find((item) => item.id === "num11-p4")!;
    function Wrapper() { const [value, setValue] = useState(""); return <FillBlankExercise exercise={exercise} value={value} onChange={setValue} />; }
    render(<Wrapper />);
    expect(screen.getByLabelText("Quan sát các bó chục và que rời").querySelectorAll(".matching-bundle")).toHaveLength(10);
    fireEvent.change(screen.getByLabelText("Số cần điền"), { target: { value: "100" } });
    expect(screen.getByLabelText("Số cần điền")).toHaveValue(100);
  });
  it("cho phép chọn dấu so sánh bằng nút", () => {
    const exercise = hundredPractice.find((item) => item.id === "num14-p2")!;
    function Wrapper() { const [value, setValue] = useState<string>(); return <CompareExercise exercise={exercise} selected={value} onSelect={setValue} />; }
    render(<Wrapper />);
    fireEvent.click(screen.getByRole("button", { name: "Chọn hoặc kéo dấu >" }));
    expect(screen.getByLabelText("Vị trí dấu so sánh")).toHaveTextContent(">");
  });
});
