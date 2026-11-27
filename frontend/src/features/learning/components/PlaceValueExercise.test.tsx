import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { tensUnitsPractice } from "../data/tensUnitsData";
import { PlaceValueExercise } from "./PlaceValueExercise";

describe("Chục và đơn vị", () => {
  it("cho phép thêm và bớt bó chục bằng nút", () => {
    const exercise = tensUnitsPractice.find((item) => item.id === "num10-p1")!;
    function Wrapper() { const [value, setValue] = useState({ tens: 0, units: 0 }); return <PlaceValueExercise exercise={exercise} value={value} onChange={setValue} />; }
    render(<Wrapper />);
    fireEvent.click(screen.getByRole("button", { name: "Thêm hoặc kéo bó 10 que" }));
    expect(screen.getByText("1 chục")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bớt 1 chục" }));
    expect(screen.getByText("0 chục")).toBeInTheDocument();
  });
  it("cho phép điền số chục và đơn vị, kể cả số không", () => {
    const exercise = tensUnitsPractice.find((item) => item.id === "num10-p5")!;
    function Wrapper() { const [value, setValue] = useState({ tens: -1, units: -1 }); return <PlaceValueExercise exercise={exercise} value={value} onChange={setValue} />; }
    render(<Wrapper />);
    fireEvent.change(screen.getByLabelText("Hàng chục"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Hàng đơn vị"), { target: { value: "0" } });
    expect(screen.getByLabelText("Hàng đơn vị")).toHaveValue(0);
  });
});
