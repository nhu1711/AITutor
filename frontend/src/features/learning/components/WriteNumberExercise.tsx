import { useEffect, useRef, useState, type PointerEvent } from "react";
import { HandwritingRecognitionAdapter } from "../recognition/HandwritingRecognitionAdapter";

/** Canvas input deliberately does not invent predictions when a model is unavailable. */
export function WriteNumberExercise({
  number,
  onRecognized,
}: {
  number: number;
  onRecognized: (value: string | undefined) => void;
}) {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const drawing = useRef(false);
  const revision = useRef(0);
  const mounted = useRef(false);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState("");
  const digits = String(number).split("");

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      revision.current += 1;
    };
  }, []);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * canvas.width) / bounds.width,
      y: ((event.clientY - bounds.top) * canvas.height) / bounds.height,
    };
  }
  function clear() {
    revision.current += 1;
    canvases.current.forEach((canvas) =>
      canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height),
    );
    setMessage("");
    onRecognized(undefined);
  }
  return (
    <div>
      <p>
        Viết số {number} vào {digits.length === 3 ? "ba ô" : digits.length === 2 ? "hai ô" : "ô"} bên dưới nhé.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        {digits.map((_, index) => (
          <canvas
            key={index}
            ref={(canvas) => {
              canvases.current[index] = canvas;
            }}
            width={200}
            height={200}
            aria-label={`Ô viết chữ số ${index + 1}`}
            style={{
              width: "min(200px, 100%)",
              border: "2px solid #168a9c",
              borderRadius: "1rem",
              touchAction: "none",
              background: "white",
            }}
            onPointerDown={(event) => {
              revision.current += 1;
              onRecognized(undefined);
              event.currentTarget.setPointerCapture(event.pointerId);
              drawing.current = true;
              const context = event.currentTarget.getContext("2d");
              const p = point(event);
              if (context) {
                context.beginPath();
                context.moveTo(p.x, p.y);
                context.lineTo(p.x + 0.01, p.y);
                context.lineWidth = 14;
                context.lineCap = "round";
                context.stroke();
              }
            }}
            onPointerMove={(event) => {
              if (!drawing.current) return;
              const context = event.currentTarget.getContext("2d");
              const p = point(event);
              context?.lineTo(p.x, p.y);
              context?.stroke();
            }}
            onPointerUp={() => {
              drawing.current = false;
            }}
            onPointerCancel={() => {
              drawing.current = false;
            }}
          />
        ))}
      </div>
      <button className="button secondary" type="button" onClick={clear}>
        Xóa và viết lại
      </button>
      <button
        className="button secondary"
        type="button"
        disabled={processing}
        onClick={async () => {
          const currentRevision = revision.current;
          setProcessing(true);
          const adapter = new HandwritingRecognitionAdapter();
          const results = await Promise.all(
            canvases.current.map((canvas) =>
              canvas
                ? adapter.recognize(canvas)
                : Promise.resolve({
                    status: "ERROR" as const,
                    provider: "local",
                    errorCode: "invalid-canvas",
                    recognizedValue: undefined,
                  }),
            ),
          );
          if (!mounted.current) return;
          setProcessing(false);
          if (currentRevision !== revision.current) return;
          if (
            results.length === digits.length &&
            results.every(
              (result) =>
                result.status === "RECOGNIZED" &&
                result.recognizedValue !== undefined,
            )
          ) {
            const value = results
              .map((result) => result.recognizedValue)
              .join("");
            onRecognized(value);
            setMessage(`Mình nhìn thấy: ${value}. Em hãy nhấn Kiểm tra nhé.`);
          } else {
            onRecognized(undefined);
            setMessage(
              results.some((result) => result.errorCode === "empty-canvas")
                ? "Em hãy viết vào mỗi ô trước nhé."
                : results.some(
                      (result) =>
                        result.status === "ERROR" ||
                        result.status === "UNSUPPORTED",
                    )
                  ? "Chưa thể mở bộ nhận diện. Em hãy kiểm tra kết nối và thử lại nhé."
                  : "Mình chưa nhìn rõ. Em hãy xóa và viết lại nhé.",
            );
          }
        }}
      >
        {processing ? "Đang nhận diện..." : "Nhận diện"}
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
