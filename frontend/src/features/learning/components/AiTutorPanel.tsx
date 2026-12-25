import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, RotateCcw, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import type {
  AiTutorMessage,
  AiTutorRequestType,
  AiTutorState,
  AiVisualAid,
} from "../../../types/aiTutor";
import { aiTutorApi } from "../api/aiTutorApi";
import {
  isVietnameseSpeechSupported,
  startVietnameseFreeSpeech,
} from "../recognition/speechRecognition";
import { speakVietnamese } from "../recognition/vietnameseTts";
import { AiVisualAidCard } from "./AiVisualAidCard";
import "./aiTutorPanel.css";

type AiTutorPanelProps = {
  runId?: string;
  onRestart?: () => Promise<void>;
};

function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "AI Tutor tạm thời chưa phản hồi được. Em vẫn có thể tiếp tục làm bài luyện tập nhé.";
}

function isProviderBusyMessage(msg: AiTutorMessage) {
  return (
    msg.outcome === "AI_UNAVAILABLE" ||
    (msg.outcome === "APPROVED_HINT_FALLBACK" &&
      msg.message.startsWith("AI Tutor tạm thời hơi bận"))
  );
}

function isLevelUpQuickReply(label: string) {
  const lower = label.toLowerCase();
  return (
    lower.includes("làm mẫu") ||
    lower.includes("từng bước") ||
    lower.includes("quên thứ tự") ||
    lower.includes("thêm một bước") ||
    lower.includes("ví dụ nhỏ hơn") ||
    lower.includes("gợi ý thêm")
  );
}

export function AiTutorPanel({ runId, onRestart }: AiTutorPanelProps) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<AiTutorState | null>(null);
  const [messages, setMessages] = useState<AiTutorMessage[]>([]);
  const [visualAids, setVisualAids] = useState<Record<number, AiVisualAid>>({});
  const [quickReplies, setQuickReplies] = useState<string[]>([
    "Gợi ý cho em",
    "Em chưa hiểu đề",
  ]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const stopSpeechRef = useRef<(() => void) | null>(null);
  const speechSupported = isVietnameseSpeechSupported();

  useEffect(() => {
    setState(null);
    setMessages([]);
    setVisualAids({});
    setDraft("");
    setError("");
    setStatusNotice("");
    setVoiceNotice("");
    stopSpeechRef.current?.();
    stopSpeechRef.current = null;
  }, [runId]);

  useEffect(() => {
    return () => {
      stopSpeechRef.current?.();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const container = messagesContainerRef.current;
    if (!container) return;
    if (typeof container.scrollTo === "function") {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, [open, messages, sending]);

  useEffect(() => {
    if (!open || !runId) return;
    let active = true;
    setLoading(true);
    setError("");
    aiTutorApi
      .getState(runId)
      .then((loaded) => {
        if (!active) return;
        setState(loaded);
        setMessages(loaded.messages);
        if (loaded.quickReplies.length > 0) setQuickReplies(loaded.quickReplies);
      })
      .catch((reason) => {
        if (!active) return;
        setError(errorMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, runId]);

  if (!runId) return null;

  async function sendRequest(
    requestType: AiTutorRequestType,
    studentMessage?: string,
    options?: { regenerate?: boolean },
  ) {
    if (!runId || sending) return;
    const cleanText = studentMessage?.trim() ?? "";
    const isRegenerate = Boolean(options?.regenerate);
    setSending(true);
    setError("");
    setStatusNotice("");

    const bubbleText =
      cleanText || (requestType === "HINT_REQUEST" ? "Gợi ý cho em" : "");
    if (bubbleText && !isRegenerate) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          turnNumber: (state?.usedTurns ?? 0) + 1,
          role: "STUDENT",
          requestType,
          responseType: null,
          supportLevel: null,
          message: bubbleText,
          outcome: "STUDENT_INPUT",
          createdAt: new Date().toISOString(),
        },
      ]);
      if (cleanText) setDraft("");
    }

    try {
      const response = await aiTutorApi.interact(runId, {
        requestType,
        studentMessage: cleanText || undefined,
      });
      if (response.interaction) {
        const added = response.interaction;
        setMessages((prev) => {
          if (isRegenerate && prev.length > 0 && prev[prev.length - 1].role !== "STUDENT") {
            return [...prev.slice(0, -1), added];
          }
          return [...prev, added];
        });
        if (response.visualAid) {
          const aid = response.visualAid;
          setVisualAids((prev) => ({ ...prev, [added.id]: aid }));
        }
        if (autoSpeak && added.role === "AI_TUTOR") {
          speakVietnamese(added.message);
        }
      } else {
        setStatusNotice(response.message);
      }
      if (response.quickReplies.length > 0) {
        setQuickReplies(response.quickReplies);
      }
      setState((prev) =>
        prev
          ? {
              ...prev,
              usedTurns: response.usedTurns,
              maxTurns: response.maxTurns,
              currentSupportLevel: response.supportLevel ?? prev.currentSupportLevel,
              sessionStatus: response.sessionStatus,
            }
          : prev,
      );
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSending(false);
    }
  }

  function handleRegenerateLast() {
    if (sending) return;
    const lastStudent = [...messages].reverse().find((m) => m.role === "STUDENT");
    const reqType: AiTutorRequestType =
      lastStudent?.requestType === "HINT_REQUEST" ||
      lastStudent?.requestType === "NEXT_STEP" ||
      lastStudent?.requestType === "STUDENT_REPLY"
        ? lastStudent.requestType
        : lastStudent?.message
          ? "STUDENT_REPLY"
          : "HINT_REQUEST";
    void sendRequest(reqType, lastStudent?.message ?? "", { regenerate: true });
  }

  const turnLimitReached = Boolean(state && state.usedTurns >= state.maxTurns);

  function toggleVoiceInput() {
    if (listening) {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
      return;
    }
    setVoiceNotice("");
    stopSpeechRef.current = startVietnameseFreeSpeech({
      onTranscript: (text) => {
        setDraft(text);
        setVoiceNotice("");
      },
      onListeningChange: (active) => setListening(active),
      onError: (msg) => setVoiceNotice(msg),
    });
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim() || turnLimitReached) return;
    void sendRequest("STUDENT_REPLY", draft);
  }

  return (
    <section className="ai-tutor-dock" aria-label="Trợ lý AI Tutor">
      {!open ? (
        <button
          type="button"
          className="ai-tutor-launcher"
          onClick={() => setOpen(true)}
          aria-expanded={false}
        >
          <span className="ai-tutor-avatar" aria-hidden="true">
            <CatemyAvatarSvg className="ai-tutor-cat-svg" />
          </span>
          <span>Cần trợ giúp? Hỏi AI Tutor</span>
          <Sparkles aria-hidden="true" size={18} />
        </button>
      ) : (
        <div className="ai-tutor-panel" role="region" aria-label="Khung trò chuyện AI Tutor">
          <header className="ai-tutor-header">
            <div className="ai-tutor-title">
              <span className="ai-tutor-avatar" aria-hidden="true">
                <CatemyAvatarSvg className="ai-tutor-cat-svg" />
              </span>
              <div>
                <strong>AI Tutor · Bạn học cùng em</strong>
                <small>
                  {state
                    ? `Lượt hỏi: ${state.usedTurns}/${state.maxTurns}`
                    : "Gợi ý nhẹ nhàng từng bước"}
                </small>
              </div>
            </div>
            <div className="ai-tutor-header-actions">
              <button
                type="button"
                className={`ai-tutor-voice-toggle ${autoSpeak ? "is-on" : ""}`}
                aria-pressed={autoSpeak}
                aria-label={autoSpeak ? "Tắt tự động đọc gợi ý" : "Bật tự động đọc gợi ý"}
                title={autoSpeak ? "Đang bật tự động đọc" : "Đang tắt tự động đọc"}
                onClick={() => setAutoSpeak((prev) => !prev)}
              >
                {autoSpeak ? (
                  <Volume2 aria-hidden="true" size={16} />
                ) : (
                  <VolumeX aria-hidden="true" size={16} />
                )}
                <span>{autoSpeak ? "Tự đọc" : "Tắt đọc"}</span>
              </button>
              <button
                type="button"
                className="ai-tutor-close"
                aria-label="Đóng AI Tutor"
                onClick={() => setOpen(false)}
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
          </header>

          {loading ? (
            <p className="ai-tutor-status" role="status">
              Đang kết nối với AI Tutor…
            </p>
          ) : null}

          {error ? (
            <div className="ai-tutor-notice ai-tutor-notice--error" role="alert">
              <p>{error}</p>
              <Button className="secondary" type="button" onClick={() => setOpen(false)}>
                Em tiếp tục làm bài
              </Button>
            </div>
          ) : null}

          {!loading && state && !state.available ? (
            <div className="ai-tutor-notice" role="status">
              <p>
                {state.unavailableReason ??
                  "AI Tutor hiện đang tạm ngưng. Em vẫn có thể tiếp tục làm bài luyện tập."}
              </p>
              <div className="ai-tutor-quick-bar">
                {onRestart && state.unavailableReason === "Lượt luyện tập đã kết thúc." ? (
                  <Button
                    type="button"
                    disabled={restarting}
                    onClick={async () => {
                      setRestarting(true);
                      setError("");
                      try {
                        await onRestart();
                      } catch (reason) {
                        setError(errorMessage(reason));
                      } finally {
                        setRestarting(false);
                      }
                    }}
                  >
                    {restarting ? "Đang mở lượt mới…" : "Bắt đầu lượt mới để hỏi AI Tutor"}
                  </Button>
                ) : null}
                <Button className="secondary" type="button" onClick={() => setOpen(false)}>
                  Em tiếp tục làm bài
                </Button>
              </div>
            </div>
          ) : null}

          {statusNotice ? (
            <p className="ai-tutor-notice" role="status">
              {statusNotice}
            </p>
          ) : null}

          {!loading && (!state || state.available) ? (
            <>
              <div
                ref={messagesContainerRef}
                className="ai-tutor-messages"
                aria-live="polite"
              >
                {messages.length === 0 ? (
                  <p className="ai-tutor-empty">
                    Em bấm <strong>Gợi ý cho em</strong> hoặc gõ câu hỏi ngắn bên dưới nhé!
                  </p>
                ) : (
                  messages.map((msg, msgIndex) => {
                    const isLatestAssistant =
                      msg.role !== "STUDENT" && msgIndex === messages.length - 1;
                    const providerBusy = isProviderBusyMessage(msg);
                    return (
                      <div
                        key={msg.id}
                        className={`ai-tutor-bubble ai-tutor-bubble--${msg.role.toLowerCase()}${providerBusy ? " ai-tutor-bubble--busy" : ""}`}
                      >
                        <p>{msg.message}</p>
                        {msg.role === "AI_TUTOR" && visualAids[msg.id] ? (
                          <AiVisualAidCard aid={visualAids[msg.id]} />
                        ) : null}
                        {msg.role !== "STUDENT" ? (
                          <div className="ai-tutor-bubble-meta">
                            {providerBusy ? (
                              <span className="ai-tutor-tag ai-tutor-tag--busy">AI tạm bận</span>
                            ) : msg.outcome === "APPROVED_HINT_FALLBACK" ? (
                              <span className="ai-tutor-tag">Gợi ý đã duyệt</span>
                            ) : null}
                            {msg.role === "AI_TUTOR" ? (
                              <button
                                type="button"
                                className="ai-tutor-speak-btn"
                                aria-label="Đọc to gợi ý"
                                onClick={() => speakVietnamese(msg.message)}
                              >
                                <Volume2 aria-hidden="true" size={16} />
                                <span>Nghe</span>
                              </button>
                            ) : null}
                            {isLatestAssistant && (!turnLimitReached || providerBusy) ? (
                              <button
                                type="button"
                                className={`ai-tutor-retry-btn${providerBusy ? " is-primary" : ""}`}
                                aria-label={providerBusy ? "Thử kết nối lại AI Tutor" : "Hỏi lại câu này"}
                                disabled={sending}
                                onClick={handleRegenerateLast}
                              >
                                <RotateCcw aria-hidden="true" size={15} />
                                <span>{providerBusy ? "Thử lại" : "Hỏi lại"}</span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
                {sending ? (
                  <p className="ai-tutor-status" role="status">
                    AI Tutor đang suy nghĩ gợi ý cho em…
                  </p>
                ) : null}
              </div>

              {turnLimitReached ? (
                <div className="ai-tutor-notice" role="status">
                  <p>Em đã dùng hết lượt hỏi cho câu này. Em hãy tiếp tục làm bài nhé!</p>
                  <Button className="secondary" type="button" onClick={() => setOpen(false)}>
                    Em tiếp tục làm bài
                  </Button>
                </div>
              ) : (
                <>
                  <div className="ai-tutor-quick-bar">
                    <button
                      type="button"
                      className="ai-tutor-chip-btn ai-tutor-chip-btn--primary"
                      disabled={sending}
                      onClick={() => void sendRequest("HINT_REQUEST")}
                    >
                      Gợi ý cho em
                    </button>
                    {quickReplies
                      .filter((label) => label !== "Gợi ý cho em")
                      .map((label) => {
                        const isLevelUp = isLevelUpQuickReply(label);
                        return (
                          <button
                            key={label}
                            type="button"
                            className={`ai-tutor-chip-btn${isLevelUp ? " ai-tutor-chip-btn--levelup" : ""}`}
                            disabled={sending}
                            onClick={() => {
                              if (label === "Em làm bài tiếp nhé" || label === "Em bấm Kiểm tra ngay") {
                                setOpen(false);
                                return;
                              }
                              if (isLevelUp) {
                                void sendRequest("NEXT_STEP", label);
                              } else {
                                void sendRequest("STUDENT_REPLY", label);
                              }
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                  </div>

                  {voiceNotice ? (
                    <p className="ai-tutor-voice-notice" role="status">
                      {voiceNotice}
                    </p>
                  ) : null}

                  <form className="ai-tutor-form" onSubmit={handleFormSubmit}>
                    <label className="sr-only" htmlFor="ai-tutor-input">
                      Nhập câu hỏi cho AI Tutor
                    </label>
                    {speechSupported ? (
                      <button
                        type="button"
                        className={`ai-tutor-mic-btn ${listening ? "is-listening" : ""}`}
                        onClick={toggleVoiceInput}
                        disabled={sending}
                        aria-label={listening ? "Dừng nói" : "Nói câu hỏi bằng giọng nói"}
                        aria-pressed={listening}
                        title={listening ? "Đang nghe em nói..." : "Bấm để nói câu hỏi"}
                      >
                        {listening ? (
                          <MicOff aria-hidden="true" size={18} />
                        ) : (
                          <Mic aria-hidden="true" size={18} />
                        )}
                      </button>
                    ) : null}
                    <input
                      id="ai-tutor-input"
                      className="ai-tutor-input"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder={
                        listening
                          ? "Đang nghe em nói…"
                          : "Em muốn hỏi điều gì về bài này?"
                      }
                      maxLength={300}
                      disabled={sending}
                    />
                    <Button type="submit" disabled={sending || !draft.trim()} aria-label="Gửi câu hỏi">
                      <Send aria-hidden="true" size={18} />
                      <span>Gửi</span>
                    </Button>
                  </form>
                </>
              )}
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
