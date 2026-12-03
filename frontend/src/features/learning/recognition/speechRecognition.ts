import { parseVietnameseNumber } from "../domain/vietnameseNumbers";
import { recognitionConfig } from "./recognitionConfig";

export type RecognitionStatus =
  | "IDLE"
  | "LISTENING"
  | "PROCESSING"
  | "RECOGNIZED"
  | "UNCERTAIN"
  | "NO_RESULT"
  | "UNSUPPORTED"
  | "PERMISSION_DENIED"
  | "ERROR";

export type RecognitionResult = {
  status: RecognitionStatus;
  recognizedValue?: string;
  confidence?: number;
  provider: string;
  modelVersion?: string;
  errorCode?: string;
};

type SpeechAlternative = { transcript: string; confidence?: number };
type SpeechEvent = { results: ArrayLike<ArrayLike<SpeechAlternative>> };
type SpeechError = { error: string };
type BrowserRecognition = {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => BrowserRecognition;

/** Web Speech can send audio to the browser vendor's speech service. */
export function startVietnameseNumberRecognition(
  onUpdate: (result: RecognitionResult) => void,
  minimumConfidence = recognitionConfig.speechMinimumConfidence,
  onListeningChange?: (listening: boolean) => void,
): () => void {
  const browser = window as typeof window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  const Constructor =
    browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const provider = "Web Speech API";
  if (!Constructor) {
    onUpdate({ status: "UNSUPPORTED", provider });
    return () => undefined;
  }
  const recognition = new Constructor();
  recognition.lang = "vi-VN";
  recognition.interimResults = false;
  let finished = false;
  let listening = false;
  const stopListening = () => {
    if (!listening) return;
    listening = false;
    onListeningChange?.(false);
  };
  recognition.onstart = () => {
    listening = true;
    onListeningChange?.(true);
  };
  recognition.onresult = (event) => {
    finished = true;
    const alternative = event.results[0]?.[0];
    const transcript = alternative?.transcript?.trim();
    const confidence = alternative?.confidence;
    const value = transcript ? parseVietnameseNumber(transcript) : null;
    onUpdate({
      status: !transcript ? "NO_RESULT" :
        value === null ||
        (confidence !== undefined && confidence < minimumConfidence)
          ? "UNCERTAIN"
          : "RECOGNIZED",
      recognizedValue: transcript,
      confidence,
      provider,
    });
  };
  recognition.onerror = ({ error }) => {
    stopListening();
    finished = true;
    onUpdate({
      status:
        error === "not-allowed" || error === "service-not-allowed"
          ? "PERMISSION_DENIED"
          : error === "no-speech" ? "NO_RESULT" : "ERROR",
      errorCode: error,
      provider,
    });
  };
  recognition.onend = () => {
    stopListening();
    if (!finished)
      onUpdate({ status: "NO_RESULT", errorCode: "no-result", provider });
  };
  try {
    recognition.start();
    onUpdate({ status: "LISTENING", provider });
  } catch {
    onUpdate({ status: "ERROR", errorCode: "start-failed", provider });
  }
  return () => {
    finished = true;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.onstart = null;
    recognition.abort();
    stopListening();
    onUpdate({ status: "IDLE", provider });
  };
}
