import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AiVisualAidCard } from "./AiVisualAidCard";

afterEach(() => cleanup());

describe("AiVisualAidCard", () => {
  it("renders tappable counting objects with caption", () => {
    render(
      <AiVisualAidCard
        aid={{
          kind: "COUNTING_OBJECTS",
          item: "apple",
          count: 3,
          caption: "Ví dụ: Đếm 1, 2, 3 quả táo",
        }}
      />,
    );

    const firstApple = screen.getByRole("button", { name: "quả táo thứ 1" });
    expect(firstApple).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(firstApple);
    expect(firstApple).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Ví dụ: Đếm 1, 2, 3 quả táo")).toBeInTheDocument();
  });

  it("renders tens-units and add-sub group visual aids", () => {
    const { rerender } = render(
      <AiVisualAidCard
        aid={{
          kind: "TENS_UNITS",
          tens: 1,
          ones: 2,
          caption: "Ví dụ: 1 bó chục và 2 que rời",
        }}
      />,
    );
    expect(screen.getByText("Bó 10")).toBeInTheDocument();

    rerender(
      <AiVisualAidCard
        aid={{
          kind: "ADD_SUB_GROUPS",
          item: "apple",
          leftCount: 2,
          rightCount: 1,
          operation: "ADD",
          caption: "Ví dụ: 2 quả táo thêm 1 quả táo",
        }}
      />,
    );
    expect(screen.getByText("+")).toBeInTheDocument();
  });
});
