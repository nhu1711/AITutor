import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { useAuth } from "../../../app/auth";
import {
  startVietnameseNumberRecognition,
  type RecognitionResult,
} from "../recognition/speechRecognition";

export function SpeakNumberExercise({
  number,
  onRecognized,
  onPrepareSound,
  onListeningChange,
}: {
  number: number;
  onRecognized: (transcript: string | undefined) => void;
  onPrepareSound?: () => unknown;
  onListeningChange?: (listening: boolean) => void;
}) {
  const { profile } = useAuth();
  const speechConsentKey = `catemy-speech-consent-${profile?.id ?? "mock-student"}`;
  const [result, setResult] = useState<RecognitionResult>({
    status: "IDLE",
    provider: "Web Speech API",
  });
  const [speechConsent, setSpeechConsent] = useState(
    () => window.sessionStorage.getItem(speechConsentKey) === "true",
  );
  const cancel = useRef<(() => void) | undefined>(undefined);
  const mounted = useRef(true);
  useEffect(
    () => {
      mounted.current = true;
      return () => {
        mounted.current = false;
        cancel.current?.();
      };
    },
    [],
  );

  function listen() {
    onPrepareSound?.();
    onRecognized(undefined);
    cancel.current = startVietnameseNumberRecognition((next) => {
      if (!mounted.current) return;
      setResult(next);
      if (next.status === "RECOGNIZED") onRecognized(next.recognizedValue);
    }, undefined, (listening) => {
      if (mounted.current) onListeningChange?.(listening);
    });
  }

  return (
    <div className="exercise-object-board speech-exercise">
      <strong className="speech-exercise-number" aria-label={`Số ${number}`}>
        {number}
      </strong>
      {!speechConsent ? (
        <label className="speech-exercise-consent">
          <input type="checkbox" checked={false} onChange={() => {
            window.sessionStorage.setItem(speechConsentKey, "true");
            setSpeechConsent(true);
          }} />
          <span>Em và phụ huynh đồng ý gửi giọng nói tới dịch vụ nhận dạng bên ngoài.</span>
        </label>
      ) : (
        <button className="speech-consent-revoke" type="button" onClick={() => {
            window.sessionStorage.removeItem(speechConsentKey);
            setSpeechConsent(false);
            cancel.current?.();
            onRecognized(undefined);
        }}>Thu hồi đồng ý dùng micro</button>
      )}
      <button
        className="button"
        type="button"
        onClick={listen}
        disabled={!speechConsent || result.status === "LISTENING"}
      >
        <Mic aria-hidden="true" size={20} />
        Bắt đầu nói
      </button>
      {result.status === "LISTENING" && (
        <button
          className="button secondary"
          type="button"
          onClick={() => cancel.current?.()}
        >
          Dừng
        </button>
      )}
      <p role="status">
        {result.status === "LISTENING"
          ? "Mình đang nghe em..."
          : result.status === "RECOGNIZED"
            ? `Mình nghe được: ${result.recognizedValue}`
            : result.status === "UNCERTAIN"
              ? "Mình chưa nghe rõ, em hãy thử lại nhé."
              : result.status === "NO_RESULT"
                ? "Mình chưa nghe thấy tiếng. Em hãy thử nói lại nhé."
              : result.status === "UNSUPPORTED"
                ? "Trình duyệt này chưa hỗ trợ nhận giọng nói."
                : result.status === "PERMISSION_DENIED"
                  ? "Hãy cho phép dùng micro rồi thử lại nhé."
                  : result.status === "ERROR"
                    ? result.errorCode === "audio-capture"
                      ? "Mình không tìm thấy micro. Em hãy kiểm tra thiết bị nhé."
                      : result.errorCode === "network"
                        ? "Kết nối nhận giọng nói gặp lỗi. Em hãy thử lại nhé."
                        : result.errorCode === "no-speech"
                          ? "Mình chưa nghe thấy tiếng. Em hãy thử nói lại nhé."
                          : "Micro chưa hoạt động. Em hãy thử lại nhé."
                    : ""}
      </p>
    </div>
  );
}
