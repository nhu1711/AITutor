import { useEffect, useRef, type ReactNode } from "react";
import cardArt from "./cardArt.html?raw";
import scene from "./scene.html?raw";
import wishes from "./wishes.html?raw";
import "./catemyLogin.css";
import "./valley.css";

/**
 * Catemy login scene from Kha's design (Catemy-Tron-Bo-v2). The illustrated layers, cats and
 * their greetings are static markup from the design; the form passed as children is the real one.
 * The 3D valley loads lazily and falls back to the SVG landscape when WebGL is unavailable.
 */
/**
 * variant "login": the designed cat-shaped card with the login form placed inside it.
 * variant "panel": same scene, with a flexible card for longer forms (register, OTP, passwords).
 */
export function LoginScene({ children, variant = "login", label = "Đăng nhập Catemy" }: {
  children: ReactNode; variant?: "login" | "panel"; label?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pauseRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const pause = pauseRef.current;
    if (!root || !canvas || !pause || typeof window.matchMedia !== "function") return;
    if (!("WebGLRenderingContext" in window)) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void Promise.all([import("three"), import("./valley.js")])
      .then(([three, valley]) => {
        if (!cancelled) cleanup = valley.mountValley(three, canvas, pause, root);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <div className={`catemy-login ${variant === "panel" ? "is-panel" : ""}`} ref={rootRef}>
      <input ref={pauseRef} className="sr" type="checkbox" id="pause" aria-label="Tạm dừng chuyển động" />
      <main className="screen">
        <canvas id="valley" ref={canvasRef} aria-hidden="true" />
        <div className="scene">
          <div className="catemy-login-fragment" dangerouslySetInnerHTML={{ __html: scene }} />
          <section className="account" aria-label={label}>
            {variant === "login"
              ? <div className="catemy-login-fragment" dangerouslySetInnerHTML={{ __html: cardArt }} />
              : null}
            {children}
          </section>
        </div>
      </main>
      <div className="catemy-login-fragment" dangerouslySetInnerHTML={{ __html: wishes }} />
    </div>
  );
}
