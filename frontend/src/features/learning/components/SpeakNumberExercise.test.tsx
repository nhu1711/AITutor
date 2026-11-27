import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SpeakNumberExercise } from "./SpeakNumberExercise";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

it("shows an actionable unsupported message without submitting an answer", () => {
  vi.stubGlobal("SpeechRecognition", undefined);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
  const onRecognized = vi.fn();
  render(<SpeakNumberExercise number={8} onRecognized={onRecognized} />);
  expect(screen.getByRole("button", { name: "Bắt đầu nói" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Bắt đầu nói" }));
  expect(screen.getByRole("status")).toHaveTextContent("chưa hỗ trợ");
  expect(onRecognized).not.toHaveBeenCalledWith("8");
});

it("stops listening when consent is withdrawn", () => {
  const abort = vi.fn();
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onresult = null;
    onerror = null;
    onend = null;
    start() {}
    abort = abort;
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const onRecognized = vi.fn();
  render(<SpeakNumberExercise number={8} onRecognized={onRecognized} />);
  const consent = screen.getByRole("checkbox");
  fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: "Bắt đầu nói" }));
  expect(screen.getByRole("status")).toHaveTextContent("đang nghe");
  fireEvent.click(screen.getByRole("button", { name: "Thu hồi đồng ý dùng micro" }));
  expect(abort).toHaveBeenCalledTimes(1);
  expect(onRecognized).toHaveBeenLastCalledWith(undefined);
});

it("asks for consent once per tab and restores it on the next question", () => {
  const { rerender } = render(<SpeakNumberExercise number={1} onRecognized={vi.fn()} />);
  fireEvent.click(screen.getByRole("checkbox"));
  rerender(<SpeakNumberExercise key="next" number={2} onRecognized={vi.fn()} />);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Bắt đầu nói" })).toBeEnabled();
});
