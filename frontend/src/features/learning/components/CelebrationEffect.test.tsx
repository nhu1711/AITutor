import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import confetti from "canvas-confetti";
import { CelebrationEffect } from "./CelebrationEffect";
import type { CelebrationConfig } from "../config/celebrationConfig";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

const enabledConfig: CelebrationConfig = { enabled: true };

afterEach(() => {
  vi.clearAllMocks();
});

it("runs confetti once for one correct API result even when it rerenders", () => {
  const { rerender, unmount } = render(
    <CelebrationEffect
      event="CORRECT"
      eventKey="attempt-from-api-1"
      config={enabledConfig}
    />,
  );

  expect(confetti).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Chính xác!")).toBeInTheDocument();

  rerender(
    <CelebrationEffect
      event="CORRECT"
      eventKey="attempt-from-api-1"
      config={enabledConfig}
    />,
  );
  expect(confetti).toHaveBeenCalledTimes(1);

  rerender(
    <CelebrationEffect
      event="CORRECT"
      eventKey="attempt-from-api-2"
      config={enabledConfig}
    />,
  );
  expect(confetti).toHaveBeenCalledTimes(2);
  unmount();
});

it("shows static praise without confetti when reduced motion is requested", () => {
  const originalMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });

  const { unmount } = render(
    <CelebrationEffect
      event="MASTERED"
      eventKey="assessment-result-1"
      config={enabledConfig}
    />,
  );

  expect(screen.getByText("Em đã làm chủ kỹ năng!")).toBeInTheDocument();
  expect(confetti).not.toHaveBeenCalled();
  unmount();
  window.matchMedia = originalMatchMedia;
});
