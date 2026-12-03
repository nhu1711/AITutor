import confetti from "canvas-confetti";
import { CheckCircle2, Sparkles, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CelebrationConfig } from "../config/celebrationConfig";

export type CelebrationEvent = "CORRECT" | "PRACTICE_COMPLETE" | "MASTERED";

type CelebrationCopy = {
  title: string;
  description: string;
  Icon: typeof CheckCircle2;
  className: string;
  particles: number;
  spread: number;
};

const celebrationCopy: Record<CelebrationEvent, CelebrationCopy> = {
  CORRECT: {
    title: "Chính xác!",
    description: "Em đã làm rất cẩn thận.",
    Icon: CheckCircle2,
    className: "celebration-feedback--correct",
    particles: 55,
    spread: 54,
  },
  PRACTICE_COMPLETE: {
    title: "Hoàn thành luyện tập!",
    description: "Em đã hoàn thành tất cả các câu trong bài luyện tập.",
    Icon: Sparkles,
    className: "celebration-feedback--complete",
    particles: 100,
    spread: 78,
  },
  MASTERED: {
    title: "Em đã làm chủ kỹ năng!",
    description: "Thật tuyệt! Em đã đạt mức MASTERED cho kỹ năng này.",
    Icon: Trophy,
    className: "celebration-feedback--mastered",
    particles: 140,
    spread: 100,
  },
};

function reducedMotionPreferred() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function usePrefersReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(reducedMotionPreferred);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mediaQuery) return;
    const update = () => setReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener?.("change", update);
    return () => mediaQuery.removeEventListener?.("change", update);
  }, []);

  return reducedMotion;
}

export function CelebrationEffect({
  event,
  eventKey,
  config,
}: {
  event: CelebrationEvent | null;
  eventKey?: string;
  config: CelebrationConfig;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const triggeredKeys = useRef(new Set<string>());
  const [visibleEvent, setVisibleEvent] = useState<CelebrationEvent | null>(
    null,
  );

  useEffect(() => {
    if (
      !event ||
      !eventKey ||
      !config.enabled ||
      triggeredKeys.current.has(eventKey)
    ) {
      return;
    }

    triggeredKeys.current.add(eventKey);
    setVisibleEvent(event);
    const copy = celebrationCopy[event];

    if (!reducedMotion) {
      confetti({
        particleCount: copy.particles,
        spread: copy.spread,
        startVelocity: event === "MASTERED" ? 38 : 28,
        origin: { y: 0.68 },
        colors: ["#168a9c", "#fff0ad", "#24436b", "#ecb13d"],
        disableForReducedMotion: true,
      });
    }

    if (config.sound?.enabled) {
      config.sound.onCelebrate?.(event);
    }

    const timeoutId = window.setTimeout(() => setVisibleEvent(null), 1800);
    return () => window.clearTimeout(timeoutId);
  }, [config, event, eventKey, reducedMotion]);

  if (!visibleEvent) return null;

  const copy = celebrationCopy[visibleEvent];
  const Icon = copy.Icon;
  return (
    <div
      className={`celebration-feedback ${copy.className}`}
      role="status"
      aria-live="polite"
    >
      <Icon aria-hidden="true" size={28} />
      <div>
        <strong>{copy.title}</strong>
        <span>{copy.description}</span>
      </div>
    </div>
  );
}
