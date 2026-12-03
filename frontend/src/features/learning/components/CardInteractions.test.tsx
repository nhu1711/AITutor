import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MatchingExercise } from "./CardInteractions";
import { withinTwentyPractice } from "../data/withinTwentyData";
import { publicExercise } from "../../../mocks/publicExercise";

it("connects independently provided public cards through keyboard-accessible buttons", () => {
  const exercise = publicExercise(withinTwentyPractice.find((item) => item.type === "MATCHING")!);
  function Board() {
    const [pairs, setPairs] = useState<Array<{ leftId: string; rightId: string }>>([]);
    return <MatchingExercise exercise={exercise} pairs={pairs} onChange={setPairs} />;
  }
  render(<Board />);
  fireEvent.click(screen.getByRole("button", { name: exercise.matchingLeftCards![0]!.label }));
  fireEvent.click(screen.getByRole("button", { name: `Nối với số ${exercise.matchingRightCards![0]!.label}` }));
  expect(screen.getByRole("status")).toHaveTextContent(`1/${exercise.matchingLeftCards!.length} cặp đã nối.`);
});
