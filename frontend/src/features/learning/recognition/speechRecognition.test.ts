import { afterEach, expect, it, vi } from "vitest";
import {
  startVietnameseNumberRecognition,
  type RecognitionResult,
} from "./speechRecognition";

afterEach(() => vi.unstubAllGlobals());

it("signals when the microphone actually starts and stops listening", () => {
  const holder: { instance?: FakeRecognition } = {};
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onresult = null;
    onerror = null;
    constructor() { holder.instance = this; }
    start() {}
    abort() {}
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const onListeningChange = vi.fn();
  startVietnameseNumberRecognition(vi.fn(), undefined, onListeningChange);
  expect(onListeningChange).not.toHaveBeenCalled();
  holder.instance?.onstart?.();
  holder.instance?.onend?.();
  expect(onListeningChange.mock.calls).toEqual([[true], [false]]);
});

it("reports unsupported browsers without treating the result as wrong", () => {
  vi.stubGlobal("SpeechRecognition", undefined);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
  const updates: RecognitionResult[] = [];
  startVietnameseNumberRecognition((result) => updates.push(result));
  expect(updates.at(-1)?.status).toBe("UNSUPPORTED");
});

it("recognizes a Vietnamese number when confidence is sufficient", () => {
  let configuredLanguage = "";
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onresult: ((event: { results: { transcript: string; confidence: number }[][] }) => void) | null = null;
    onerror = null;
    onend = null;
    start() {
      configuredLanguage = this.lang;
      queueMicrotask(() => this.onresult?.({ results: [[{ transcript: "tám", confidence: 0.95 }]] }));
    }
    abort() {}
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const updates: RecognitionResult[] = [];
  startVietnameseNumberRecognition((result) => updates.push(result));
  return Promise.resolve().then(() => {
    expect(configuredLanguage).toBe("vi-VN");
    expect(updates.at(-1)).toMatchObject({ status: "RECOGNIZED", recognizedValue: "tám" });
  });
});

it("reports denied microphone access separately from grading", async () => {
  let instance: FakeRecognition;
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onresult = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend = null;
    constructor() {
      // The test needs the instance created by the browser API constructor.
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      instance = this;
    }
    start() {}
    abort() {}
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const updates: RecognitionResult[] = [];
  startVietnameseNumberRecognition((result) => updates.push(result));
  await Promise.resolve();
  instance!.onerror?.({ error: "not-allowed" });
  expect(updates.map((result) => result.status)).toEqual([
    "LISTENING",
    "PERMISSION_DENIED",
  ]);
});

it("reports uncertain speech and permits cancellation", () => {
  let receive: ((event: { results: { transcript: string; confidence: number }[][] }) => void) | null = null;
  const abort = vi.fn();
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onresult: typeof receive = null;
    onerror = null;
    onend = null;
    start() { receive = this.onresult; }
    abort = abort;
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const updates: RecognitionResult[] = [];
  const cancel = startVietnameseNumberRecognition((result) => updates.push(result));
  if (!receive) throw new Error("Missing result listener");
  (receive as (event: { results: { transcript: string; confidence: number }[][] }) => void)({ results: [[{ transcript: "tám", confidence: 0.2 }]] });
  expect(updates.at(-1)?.status).toBe("UNCERTAIN");
  cancel();
  expect(abort).toHaveBeenCalled();
  expect(updates.at(-1)?.status).toBe("IDLE");
});

it.each(["network", "audio-capture", "no-speech"])("reports %s as a recognition error", (errorCode) => {
  let notify: ((event: { error: string }) => void) | null = null;
  class FakeRecognition {
    lang = "";
    interimResults = false;
    onresult = null;
    onerror: typeof notify = null;
    onend = null;
    start() { notify = this.onerror; }
    abort() {}
  }
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  const updates: RecognitionResult[] = [];
  startVietnameseNumberRecognition((result) => updates.push(result));
  if (!notify) throw new Error("Missing error listener");
  (notify as (event: { error: string }) => void)({ error: errorCode });
  expect(updates.at(-1)).toMatchObject({ status: errorCode === "no-speech" ? "NO_RESULT" : "ERROR", errorCode });
});
