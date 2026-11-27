import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { tensUnitsPractice } from "../data/tensUnitsData";
import { RoundTensSorting } from "./RoundTensSorting";

describe("Phân loại số tròn chục", () => {
  it("chọn thẻ, đưa vào khay và chuyển sang khay khác", () => {
    const exercise = tensUnitsPractice.find((item) => item.id === "num09-p1")!;
    function Wrapper() { const [values, setValues] = useState<Record<string, string>>({}); return <RoundTensSorting exercise={exercise} values={values} onChange={setValues} />; }
    render(<Wrapper />);
    fireEvent.click(screen.getByRole("button", { name: "Chọn hoặc kéo số 20" }));
    fireEvent.click(screen.getByRole("button", { name: "Đưa thẻ đã chọn vào Số tròn chục" }));
    expect(screen.getByText("Đã xếp 1/4 thẻ.")).toBeInTheDocument();
    expect(screen.getByLabelText("Thẻ chưa phân loại")).not.toHaveTextContent("20");
    fireEvent.click(screen.getByRole("button", { name: "Chọn hoặc kéo số 20" }));
    fireEvent.click(screen.getByRole("button", { name: "Đưa thẻ đã chọn vào Không tròn chục" }));
    expect(screen.getByText("Đã xếp 1/4 thẻ.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đưa thẻ đã chọn vào Không tròn chục" }).parentElement).toHaveTextContent("20");
  });
});
