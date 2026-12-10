import { useEffect, useState } from "react";
import { Bot, Send, Sparkles, Volume2, X } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import type { AiTutorMessage, AiTutorRequestType, AiTutorState } from "../../../types/aiTutor";
import { aiTutorApi } from "../api/aiTutorApi";
import { speakVietnamese } from "../recognition/vietnameseTts";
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

export function AiTutorPanel({ runId, onRestart }: AiTutorPanelProps) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<AiTutorState | null>(null);
  const [messages, setMessages] = useState<AiTutorMessage[]>([]);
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

  useEffect(() => {
    setState(null);
    setMessages([]);
    setDraft("");
    setError("");
    setStatusNotice("");
  }, [runId]);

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

  async function sendRequest(requestType: AiTutorRequestType, studentMessage?: string) {
    if (!runId || sending) return;
    const cleanText = studentMessage?.trim() ?? "";
    setSending(true);
    setError("");
    setStatusNotice("");

    if (cleanText) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          turnNumber: (state?.usedTurns ?? 0) + 1,
          role: "STUDENT",
          requestType,
          responseType: null,
          supportLevel: null,
          message: cleanText,
          outcome: "STUDENT_INPUT",
          createdAt: new Date().toISOString(),
        },
      ]);
      setDraft("");
    }

    try {
      const response = await aiTutorApi.interact(runId, {
        requestType,
        studentMessage: cleanText || undefined,
      });
      if (response.interaction) {
        const added = response.interaction;
        setMessages((prev) => [...prev, added]);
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

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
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
            <Bot size={22} />
          </span>
          <span>Cần trợ giúp? Hỏi AI Tutor</span>
          <Sparkles aria-hidden="true" size={18} />
        </button>
      ) : (
        <div className="ai-tutor-panel" role="region" aria-label="Khung trò chuyện AI Tutor">
          <header className="ai-tutor-header">
            <div className="ai-tutor-title">
              <span className="ai-tutor-avatar" aria-hidden="true">
                <Bot size={22} />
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
            <button
              type="button"
              className="ai-tutor-close"
              aria-label="Đóng AI Tutor"
              onClick={() => setOpen(false)}
            >
              <X aria-hidden="true" size={20} />
            </button>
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
              <div className="ai-tutor-messages" aria-live="polite">
                {messages.length === 0 ? (
                  <p className="ai-tutor-empty">
                    Em bấm <strong>Gợi ý cho em</strong> hoặc gõ câu hỏi ngắn bên dưới nhé!
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`ai-tutor-bubble ai-tutor-bubble--${msg.role.toLowerCase()}`}
                    >
                      <p>{msg.message}</p>
                      {msg.role === "AI_TUTOR" ? (
                        <div className="ai-tutor-bubble-meta">
                          {msg.outcome === "APPROVED_HINT_FALLBACK" ? (
                            <span className="ai-tutor-tag">Gợi ý đã duyệt</span>
                          ) : null}
                          <button
                            type="button"
                            className="ai-tutor-speak-btn"
                            aria-label="Đọc to gợi ý"
                            onClick={() => speakVietnamese(msg.message)}
                          >
                            <Volume2 aria-hidden="true" size={16} />
                            <span>Nghe</span>
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
                {sending ? (
                  <p className="ai-tutor-status" role="status">
                    AI Tutor đang suy nghĩ gợi ý cho em…
                  </p>
                ) : null}
              </div>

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
                  .map((label) => (
                    <button
                      key={label}
                      type="button"
                      className="ai-tutor-chip-btn"
                      disabled={sending}
                      onClick={() => {
                        if (label === "Em làm bài tiếp nhé") {
                          setOpen(false);
                          return;
                        }
                        if (label.toLowerCase().includes("gợi ý thêm") || label.toLowerCase().includes("từng bước")) {
                          void sendRequest("NEXT_STEP", label);
                        } else {
                          void sendRequest("STUDENT_REPLY", label);
                        }
                      }}
                    >
                      {label}
                    </button>
                  ))}
              </div>

              <form className="ai-tutor-form" onSubmit={handleFormSubmit}>
                <label className="sr-only" htmlFor="ai-tutor-input">
                  Nhập câu hỏi cho AI Tutor
                </label>
                <input
                  id="ai-tutor-input"
                  className="ai-tutor-input"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Em muốn hỏi điều gì về bài này?"
                  maxLength={300}
                  disabled={sending}
                />
                <Button type="submit" disabled={sending || !draft.trim()} aria-label="Gửi câu hỏi">
                  <Send aria-hidden="true" size={18} />
                  <span>Gửi</span>
                </Button>
              </form>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
