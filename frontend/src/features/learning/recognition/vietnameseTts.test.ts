import { afterEach, expect, it, vi } from "vitest";
import { speakVietnamese, stopVietnameseSpeech } from "./vietnameseTts";

afterEach(() => vi.unstubAllGlobals());

it("returns false if speech synthesis is unavailable", () => {
  vi.stubGlobal("speechSynthesis", undefined);
  vi.stubGlobal("SpeechSynthesisUtterance", undefined);
  expect(speakVietnamese("Xin chào")).toBe(false);
});

it("cancels prior speech before speaking and can stop playback", () => {
  const cancel = vi.fn();
  const speak = vi.fn();
  vi.stubGlobal("speechSynthesis", { cancel, speak, getVoices: () => [] });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      lang = "";
      voice = null;
    },
  );
  expect(speakVietnamese("Xin chào")).toBe(true);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(speak).toHaveBeenCalledTimes(1);
  stopVietnameseSpeech();
  expect(cancel).toHaveBeenCalledTimes(2);
});
