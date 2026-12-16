import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Link } from "react-router-dom";
import { CatemyAvatarSvg } from "../../../components/ui/CatemyMascot";
import {
  CatemyCinemaActor,
  CatemyReachingArm,
  type CatCinemaMood,
  type CatStagePose,
  type FlatCatVariant,
  type PawOrigin,
} from "./CatemyCinemaActors";
import { MathObjectArtwork } from "./MathObjectArtwork";
import {
  speakVietnamese,
  stopVietnameseSpeech,
} from "../recognition/vietnameseTts";
import type {
  InteractiveLessonScript,
  InteractiveScene,
} from "../data/interactiveLessons";
import "./interactiveLessonPlayer.css";

type AudioCue = { atSec: number; fn: () => void };
type CameraState = { scale: number; tx: number; ty: number };

const CONFETTI_COLORS = ["#ffe01b", "#ff3b5c", "#00d67d", "#38bdf8", "#a855f7"];

function poseForScene(scene: InteractiveScene): {
  cat: FlatCatVariant;
  pose: CatStagePose;
  pawOrigin: PawOrigin;
} {
  switch (scene.type) {
    case "INTRO":
      return { cat: "calico", pose: "hero-big", pawOrigin: "bottom" };
    case "DEMO_COUNT":
      return { cat: "tuxedo", pose: "peek-left", pawOrigin: "left" };
    case "DEMO_SCATTERED":
      return { cat: "ginger", pose: "hang-ceiling", pawOrigin: "top" };
    case "DEMO_TRAY":
      return { cat: "tabby", pose: "peek-right", pawOrigin: "right" };
    case "QUIZ_TAP_CHOICE":
      return { cat: "ginger", pose: "hang-ceiling", pawOrigin: "top" };
    case "QUIZ_CHOICE":
      return scene.layout === "groups"
        ? { cat: "black", pose: "pounce-left", pawOrigin: "left" }
        : { cat: "siamese", pose: "box-peek", pawOrigin: "bottom" };
    case "OUTRO":
      return { cat: "calico", pose: "hero-big", pawOrigin: "bottom" };
  }
}

function playTone(
  freq: number,
  endFreq: number,
  duration = 0.12,
  type: OscillatorType = "sine",
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      endFreq,
      ctx.currentTime + duration,
    );
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.01);
    setTimeout(() => {
      void ctx.close();
    }, Math.round((duration + 0.1) * 1000));
  } catch {
    // Ignore audio context restrictions in headless/test environments
  }
}

function playPop(step = 0) {
  playTone(460 + step * 65, (460 + step * 65) * 1.42, 0.1, "sine");
}

function playChime() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playTone(f, f * 1.15, 0.12, "sine"), i * 80);
  });
}

function playBoing() {
  playTone(300, 165, 0.22, "triangle");
}

export function InteractiveLessonPlayer({
  lesson,
  practiceTo,
}: {
  lesson: InteractiveLessonScript;
  practiceTo: string;
}) {
  const [started, setStarted] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [completedScenes, setCompletedScenes] = useState<Set<number>>(
    () => new Set(),
  );
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [catMood, setCatMood] = useState<CatCinemaMood>("happy");
  const [speechText, setSpeechText] = useState(
    lesson.scenes[0]?.type === "INTRO" ? lesson.scenes[0].speech : "",
  );
  const [showNextBtn, setShowNextBtn] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  // Scene-specific visual & cinematic camera state
  const [litIndices, setLitIndices] = useState<number[]>([]);
  const [showBigTotal, setShowBigTotal] = useState(false);
  const [trayCount, setTrayCount] = useState(0);
  const [zeroLit, setZeroLit] = useState(false);
  const [camera, setCamera] = useState<CameraState>({ scale: 1, tx: 0, ty: 0 });
  const [pawTarget, setPawTarget] = useState<{
    x: number;
    y: number;
    origin: PawOrigin;
    tapKey: number;
  } | null>(null);

  // Quiz state
  const [quizLocked, setQuizLocked] = useState(false);
  const [chosenOption, setChosenOption] = useState<number | null>(null);
  const [guidedOption, setGuidedOption] = useState<number | null>(null);
  const [tappedOrder, setTappedOrder] = useState<number[]>([]);

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Record<number, HTMLElement | null>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const intervalRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const voiceEnabledRef = useRef(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;

  const scene: InteractiveScene = lesson.scenes[sceneIndex] ?? lesson.scenes[0];
  const {
    cat: sceneCat,
    pose: scenePose,
    pawOrigin: scenePawOrigin,
  } = poseForScene(scene);

  const stopAllMedia = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    stopVietnameseSpeech();
    setIsPaused(false);
    setIsSpeaking(false);
  }, []);

  const scheduleLater = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  /**
   * Moves the directional Catemy arm to tap the exact DOM tile AND zooms/pans the camera gently toward it!
   */
  const reachAndFocusTile = useCallback(
    (tileIndex: number, origin: PawOrigin) => {
      const body = bodyRef.current;
      const tile = tileRefs.current[tileIndex];
      if (!body || !tile) return;

      const bodyRect = body.getBoundingClientRect();
      const tileRect = tile.getBoundingClientRect();
      const centerX = tileRect.left - bodyRect.left + tileRect.width / 2;
      const centerY = tileRect.top - bodyRect.top + tileRect.height / 2;

      const x =
        origin === "left"
          ? centerX - 68
          : origin === "right"
            ? centerX + 4
            : centerX - 32;
      const y =
        origin === "top"
          ? centerY - 122
          : origin === "bottom"
            ? centerY - 14
            : centerY - 62;

      setPawTarget((prev) => ({
        x,
        y,
        origin,
        tapKey: (prev?.tapKey ?? 0) + 1,
      }));

      // Gentle cinematic pan & zoom toward the active object
      const normX = (centerX / Math.max(1, bodyRect.width) - 0.5) * -28;
      const normY = (centerY / Math.max(1, bodyRect.height) - 0.5) * -16;
      setCamera({ scale: 1.08, tx: normX, ty: normY });
    },
    [],
  );

  const playSyncedAudio = useCallback(
    (
      audioUrl: string,
      fallbackText: string,
      cues: AudioCue[],
      onEnd?: () => void,
    ) => {
      stopAllMedia();
      const fired = new Set<number>();

      const fireUpTo = (sec: number) => {
        cues.forEach((cue, idx) => {
          if (!fired.has(idx) && sec >= cue.atSec) {
            fired.add(idx);
            cue.fn();
          }
        });
      };
      const fireAll = () => fireUpTo(999);

      if (!voiceEnabledRef.current) {
        cues.forEach((cue, idx) => {
          scheduleLater(() => {
            if (!fired.has(idx)) {
              fired.add(idx);
              cue.fn();
            }
          }, Math.round(cue.atSec * 450));
        });
        if (onEnd) {
          scheduleLater(() => {
            fireAll();
            onEnd();
          }, 2600);
        }
        return;
      }

      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      setIsSpeaking(true);

      intervalRef.current = window.setInterval(() => {
        if (audioRef.current !== audio || audio.paused) return;
        fireUpTo(audio.currentTime);
      }, 50);

      audio.onended = () => {
        if (audioRef.current !== audio) return;
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setIsSpeaking(false);
        fireAll();
        onEnd?.();
      };

      const fallbackToTts = () => {
        if (audioRef.current !== audio) return;
        if (intervalRef.current !== null) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setIsSpeaking(true);
        cues.forEach((cue, idx) => {
          scheduleLater(() => {
            if (!fired.has(idx)) {
              fired.add(idx);
              cue.fn();
            }
          }, Math.round(cue.atSec * 850));
        });
        speakVietnamese(fallbackText);
        if (onEnd) {
          scheduleLater(() => {
            setIsSpeaking(false);
            fireAll();
            onEnd();
          }, Math.max(3000, fallbackText.length * 65));
        }
      };

      audio.onerror = fallbackToTts;
      audio.play().catch(fallbackToTts);
    },
    [scheduleLater, stopAllMedia],
  );

  const runScene = useCallback(
    (idx: number) => {
      stopAllMedia();
      const target = lesson.scenes[idx];
      if (!target) return;
      const { pawOrigin } = poseForScene(target);

      setSceneIndex(idx);
      setCatMood("happy");
      setShowNextBtn(false);
      setLitIndices([]);
      setShowBigTotal(false);
      setTrayCount(0);
      setZeroLit(false);
      setPawTarget(null);
      setCamera({ scale: 1, tx: 0, ty: 0 });
      setQuizLocked(false);
      setChosenOption(null);
      setGuidedOption(null);
      setTappedOrder([]);
      tileRefs.current = {};

      const markDoneAndContinue = (autoAdvanceMs?: number) => {
        setPawTarget(null);
        setCamera({ scale: 1, tx: 0, ty: 0 });
        setCatMood("happy");
        setCompletedScenes((prev) => new Set(prev).add(idx));
        setShowNextBtn(true);
        if (autoAdvanceMs && idx < lesson.scenes.length - 1) {
          scheduleLater(() => runScene(idx + 1), autoAdvanceMs);
        }
      };

      if (target.type === "INTRO") {
        setSpeechText(target.speech);
        scheduleLater(() => setCamera({ scale: 1.05, tx: 0, ty: -4 }), 400);
        playSyncedAudio(target.audioUrl, target.speech, [], () =>
          markDoneAndContinue(900),
        );
      } else if (target.type === "DEMO_COUNT") {
        setSpeechText(target.speech);
        const cues: AudioCue[] = target.itemCueTimesSec.map((sec, i) => ({
          atSec: sec,
          fn: () => {
            setCatMood("pointing");
            reachAndFocusTile(i, pawOrigin);
            setLitIndices((prev) => (prev.includes(i) ? prev : [...prev, i]));
            playPop(i);
          },
        }));
        cues.push({
          atSec: target.totalCueTimeSec,
          fn: () => {
            setPawTarget(null);
            setCamera({ scale: 1.03, tx: 0, ty: 0 });
            setCatMood("celebrate");
            setShowBigTotal(true);
            playChime();
          },
        });
        playSyncedAudio(target.audioUrl, target.speech, cues, () =>
          markDoneAndContinue(1000),
        );
      } else if (target.type === "DEMO_SCATTERED") {
        setSpeechText(target.speech);
        const cues: AudioCue[] = target.itemCueTimesSec.map((sec, i) => ({
          atSec: sec,
          fn: () => {
            setCatMood("pointing");
            reachAndFocusTile(i, "top");
            setLitIndices((prev) => (prev.includes(i) ? prev : [...prev, i]));
            playPop(i);
          },
        }));
        playSyncedAudio(target.audioUrl, target.speech, cues, () =>
          markDoneAndContinue(1000),
        );
      } else if (target.type === "DEMO_TRAY") {
        setSpeechText(target.speech);
        const cues: AudioCue[] = target.itemCueTimesSec.map((sec, i) => ({
          atSec: sec,
          fn: () => {
            setCatMood("pointing");
            setCamera({ scale: 1.06, tx: 14, ty: 0 });
            setTrayCount(i + 1);
            playPop(i);
          },
        }));
        cues.push({
          atSec: target.zeroCueTimeSec,
          fn: () => {
            setCamera({ scale: 1.07, tx: -18, ty: 0 });
            setZeroLit(true);
            playPop(5);
          },
        });
        playSyncedAudio(target.audioUrl, target.speech, cues, () =>
          markDoneAndContinue(1100),
        );
      } else if (
        target.type === "QUIZ_CHOICE" ||
        target.type === "QUIZ_TAP_CHOICE"
      ) {
        setSpeechText(target.prompt);
        playSyncedAudio(target.audioPromptUrl, target.prompt, []);
      } else if (target.type === "OUTRO") {
        setCatMood("celebrate");
        setCamera({ scale: 1.05, tx: 0, ty: -4 });
        setConfettiKey((k) => k + 1);
        playChime();
        setSpeechText(target.speech);
        playSyncedAudio(target.audioUrl, target.speech, [], () => {
          setCompletedScenes((prev) => new Set(prev).add(idx));
          setShowNextBtn(true);
        });
      }
    },
    [
      lesson.scenes,
      playSyncedAudio,
      reachAndFocusTile,
      scheduleLater,
      stopAllMedia,
    ],
  );

  useEffect(() => () => stopAllMedia(), [stopAllMedia]);

  function handleAnswer(option: number) {
    if (quizLocked) return;
    if (scene.type !== "QUIZ_CHOICE" && scene.type !== "QUIZ_TAP_CHOICE")
      return;
    setQuizLocked(true);
    setChosenOption(option);
    stopAllMedia();

    if (option === scene.answer) {
      setCatMood("celebrate");
      setCamera({ scale: 1.05, tx: 0, ty: -4 });
      setConfettiKey((k) => k + 1);
      playChime();
      setSpeechText(scene.correctMsg);
      setCompletedScenes((prev) => new Set(prev).add(sceneIndex));
      playSyncedAudio(scene.audioCorrectUrl, scene.correctMsg, [], () => {
        setCamera({ scale: 1, tx: 0, ty: 0 });
        setShowNextBtn(true);
        if (sceneIndex < lesson.scenes.length - 1) {
          scheduleLater(() => runScene(sceneIndex + 1), 950);
        }
      });
    } else {
      setCatMood("shake");
      playBoing();
      setSpeechText(scene.wrongMsg);
      setLitIndices([]);
      setTappedOrder([]);

      playSyncedAudio(scene.audioWrongUrl, scene.wrongMsg, [], () => {
        setCatMood("pointing");
        setSpeechText(scene.fixedMsg);
        const fixCues: AudioCue[] = scene.fixedItemCueTimesSec.map(
          (sec, i) => ({
            atSec: sec,
            fn: () => {
              reachAndFocusTile(i, scenePawOrigin);
              setLitIndices((prev) =>
                prev.includes(i) ? prev : [...prev, i],
              );
              playPop(i);
            },
          }),
        );
        fixCues.push({
          atSec: scene.fixedAnswerCueTimeSec,
          fn: () => {
            setPawTarget(null);
            setCamera({ scale: 1, tx: 0, ty: 0 });
            setCatMood("happy");
            setGuidedOption(scene.answer);
            playChime();
          },
        });
        playSyncedAudio(scene.audioFixedUrl, scene.fixedMsg, fixCues, () => {
          setPawTarget(null);
          setCamera({ scale: 1, tx: 0, ty: 0 });
          setCatMood("happy");
          setCompletedScenes((prev) => new Set(prev).add(sceneIndex));
          setShowNextBtn(true);
        });
      });
    }
  }

  function handleTapStar(index: number) {
    if (quizLocked) return;
    setTappedOrder((prev) => {
      if (prev.includes(index)) return prev;
      playPop(prev.length);
      return [...prev, index];
    });
  }

  function togglePause() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play();
      setIsPaused(false);
      setIsSpeaking(true);
    } else {
      audio.pause();
      setIsPaused(true);
      setIsSpeaking(false);
    }
  }

  function toggleVoice() {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) stopAllMedia();
      return next;
    });
  }

  const isQuiz =
    scene.type === "QUIZ_CHOICE" || scene.type === "QUIZ_TAP_CHOICE";

  return (
    <section
      className="ilp-shell"
      aria-label={`Bài giảng tương tác: ${lesson.title}`}
    >
      {/* Top Timeline */}
      <div
        className="ilp-timeline"
        role="tablist"
        aria-label="Các cảnh bài giảng"
      >
        {lesson.scenes.map((sc, idx) => (
          <button
            key={sc.id}
            type="button"
            role="tab"
            aria-selected={idx === sceneIndex && started}
            className={`ilp-pill ${
              idx === sceneIndex && started
                ? "is-active"
                : completedScenes.has(idx)
                  ? "is-done"
                  : ""
            }`}
            onClick={() => {
              setStarted(true);
              runScene(idx);
            }}
          >
            {sc.shortLabel}
          </button>
        ))}
      </div>

      {/* 16:9 Cinema Stage */}
      <div className={`ilp-stage is-${scene.theme}`}>
        {confettiKey > 0 ? (
          <div key={confettiKey} className="ilp-confetti" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className="ilp-confetti-piece"
                style={{
                  left: `${(i * 4.2) % 98}%`,
                  top: "-10px",
                  background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                  animationDelay: `${(i % 6) * 0.06}s`,
                }}
              />
            ))}
          </div>
        ) : null}

        {!started ? (
          <div className="ilp-start-overlay">
            <div className="ilp-start-cat" aria-hidden="true">
              <CatemyAvatarSvg />
            </div>
            <h2>{lesson.title}</h2>
            <button
              type="button"
              className="shv4-btn shv4-btn--yellow"
              onClick={() => {
                setStarted(true);
                runScene(0);
              }}
            >
              <Play aria-hidden="true" size={18} />
              <span>Bắt đầu xem bài giảng</span>
            </button>
          </div>
        ) : null}

        {/* Diverse Gouache Cat Cast peeking from ceiling / walls / stage! */}
        {started ? (
          <CatemyCinemaActor
            key={`${scene.id}-${sceneCat}-${scenePose}`}
            cat={sceneCat}
            pose={scenePose}
            mood={catMood}
            isSpeaking={isSpeaking}
          />
        ) : null}

        <div className="ilp-stage-top">
          <span className={`ilp-tag ${isQuiz ? "is-quiz" : ""}`}>
            {scene.tag}
          </span>
          <span className="ilp-tag is-status">
            {isQuiz
              ? "⏸ Đang chờ em tương tác"
              : isPaused
                ? "⏸ Tạm dừng"
                : "▶ Đang phát"}
          </span>
        </div>

        {/* Dynamic Camera Layer (Zoom & Pan!) */}
        <div
          className="ilp-camera"
          style={{
            transform: `translate3d(${camera.tx}px, ${camera.ty}px, 0) scale(${camera.scale})`,
          }}
        >
          <div className="ilp-body" ref={bodyRef}>
            {pawTarget ? (
              <CatemyReachingArm
                x={pawTarget.x}
                y={pawTarget.y}
                origin={pawTarget.origin}
                tapKey={pawTarget.tapKey}
                cat={sceneCat}
              />
            ) : null}

            {scene.type === "INTRO" ? (
              <div className="ilp-intro">
                <h3>{scene.headline}</h3>
                <div className="ilp-num-strip">
                  {scene.numbers.map((num, i) => (
                    <span
                      key={num}
                      className="ilp-num-chip"
                      style={{ animationDelay: `${i * 0.09}s` }}
                    >
                      {num}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {scene.type === "DEMO_COUNT" ? (
              <div className="ilp-row">
                {Array.from({ length: scene.count }, (_, i) => (
                  <div
                    key={i}
                    ref={(el) => {
                      tileRefs.current[i] = el;
                    }}
                    className={`ilp-tile ${litIndices.includes(i) ? "is-lit" : ""}`}
                  >
                    <MathObjectArtwork symbol={scene.symbol} />
                    <span className="ilp-tile-badge">{i + 1}</span>
                  </div>
                ))}
                {showBigTotal ? (
                  <div className="ilp-total-pop">{scene.count}</div>
                ) : null}
              </div>
            ) : null}

            {scene.type === "DEMO_SCATTERED" ? (
              <div className="ilp-scattered">
                {scene.positions.map((pos, i) => (
                  <div
                    key={i}
                    ref={(el) => {
                      tileRefs.current[i] = el;
                    }}
                    className={`ilp-tile ${litIndices.includes(i) ? "is-lit" : ""}`}
                    style={{
                      position: "absolute",
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                    }}
                  >
                    <MathObjectArtwork symbol={scene.symbol} />
                    <span className="ilp-tile-badge">{i + 1}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {scene.type === "DEMO_TRAY" ? (
              <div className="ilp-tray-demo">
                <div className="ilp-tray-box">
                  <span className="ilp-tray-title">
                    Khay của em (lấy đủ {scene.targetCount} quả)
                  </span>
                  <div className="ilp-tray-items">
                    {Array.from({ length: trayCount }, (_, i) => (
                      <div
                        key={i}
                        className="ilp-tile is-lit ilp-tray-drop"
                        style={{ width: 58, height: 58 }}
                      >
                        <MathObjectArtwork
                          symbol={scene.symbol}
                          className="math-object-art is-basket"
                        />
                        <span className="ilp-tile-badge">{i + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  className={`ilp-tray-box is-zero ${zeroLit ? "is-lit" : ""}`}
                >
                  <span className="ilp-tray-title">Khay trống = 0</span>
                  <div className="ilp-tray-items">
                    <span
                      className="ilp-total-pop"
                      style={{
                        margin: 0,
                        width: 64,
                        height: 64,
                        fontSize: "2rem",
                        background: "#ffe01b",
                      }}
                    >
                      0
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {scene.type === "QUIZ_CHOICE" ? (
              scene.layout === "groups" && scene.groups ? (
                <div className="ilp-groups">
                  {(() => {
                    let runningIdx = 0;
                    return scene.groups.map((groupCount, gIdx) => (
                      <div key={gIdx} className="ilp-group-box">
                        {Array.from({ length: groupCount }, () => {
                          const idx = runningIdx++;
                          return (
                            <div
                              key={idx}
                              ref={(el) => {
                                tileRefs.current[idx] = el;
                              }}
                              className={`ilp-tile ${litIndices.includes(idx) ? "is-lit" : ""}`}
                            >
                              <MathObjectArtwork symbol={scene.symbol} />
                              <span className="ilp-tile-badge">{idx + 1}</span>
                            </div>
                          );
                        })}
                      </div>
                    ));
                  })()}
                </div>
              ) : (
                <div className="ilp-row">
                  {Array.from({ length: scene.count }, (_, i) => (
                    <div
                      key={i}
                      ref={(el) => {
                        tileRefs.current[i] = el;
                      }}
                      className={`ilp-tile ${litIndices.includes(i) ? "is-lit" : ""}`}
                    >
                      <MathObjectArtwork symbol={scene.symbol} />
                      <span className="ilp-tile-badge">{i + 1}</span>
                    </div>
                  ))}
                </div>
              )
            ) : null}

            {scene.type === "QUIZ_TAP_CHOICE" ? (
              <div className="ilp-scattered">
                {scene.positions.map((pos, i) => {
                  const tapRank = tappedOrder.indexOf(i);
                  const isLit = quizLocked
                    ? litIndices.includes(i)
                    : tapRank >= 0;
                  const badgeNum = quizLocked ? i + 1 : tapRank + 1;
                  return (
                    <button
                      key={i}
                      ref={(el) => {
                        tileRefs.current[i] = el;
                      }}
                      type="button"
                      aria-label={`Đếm ngôi sao ${i + 1}`}
                      className={`ilp-tile is-clickable ${isLit ? "is-lit" : ""}`}
                      style={{
                        position: "absolute",
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                      }}
                      onClick={() => handleTapStar(i)}
                    >
                      <MathObjectArtwork symbol={scene.symbol} />
                      <span className="ilp-tile-badge">
                        {badgeNum > 0 ? badgeNum : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {scene.type === "OUTRO" ? (
              <div className="ilp-tips">
                {scene.tips.map((tip, i) => (
                  <div key={tip} className="ilp-tip-card">
                    <span className="ilp-tip-num">{i + 1}</span>
                    <strong>{tip}</strong>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Quiz Choice Bar */}
        {isQuiz ? (
          <div className="ilp-choices" aria-label="Chọn đáp án">
            {scene.options.map((opt) => {
              const isCorrect = chosenOption === opt && opt === scene.answer;
              const isWrong = chosenOption === opt && opt !== scene.answer;
              const isGuided = guidedOption === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={quizLocked}
                  className={`ilp-choice-btn ${
                    isCorrect
                      ? "is-correct"
                      : isWrong
                        ? "is-wrong"
                        : isGuided
                          ? "is-guided"
                          : ""
                  }`}
                  onClick={() => handleAnswer(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Subtitle / Dialogue Bar */}
        <div className="ilp-dock">
          <div className="ilp-speech">
            <p>{speechText}</p>
            {showNextBtn ? (
              sceneIndex < lesson.scenes.length - 1 ? (
                <button
                  type="button"
                  className="shv4-btn shv4-btn--yellow shv4-btn--sm"
                  onClick={() => runScene(sceneIndex + 1)}
                >
                  <span>Tiếp tục</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </button>
              ) : (
                <Link
                  className="shv4-btn shv4-btn--yellow shv4-btn--sm"
                  to={practiceTo}
                >
                  <span>Luyện tập ngay</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              )
            ) : null}
          </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="ilp-controls">
        <div className="ilp-ctrl-group">
          <button
            type="button"
            className="button secondary ilp-icon-btn"
            aria-label="Cảnh trước"
            title="Cảnh trước"
            disabled={!started || sceneIndex === 0}
            onClick={() => runScene(sceneIndex - 1)}
          >
            <ArrowLeft aria-hidden="true" size={18} />
          </button>
          <button
            type="button"
            className="button ilp-icon-btn"
            aria-label={isPaused ? "Phát tiếp" : "Tạm dừng"}
            title={isPaused ? "Phát tiếp" : "Tạm dừng"}
            disabled={!started}
            onClick={togglePause}
          >
            {isPaused ? (
              <Play aria-hidden="true" size={18} />
            ) : (
              <Pause aria-hidden="true" size={18} />
            )}
          </button>
          <button
            type="button"
            className="button secondary ilp-icon-btn"
            aria-label="Nghe lại"
            title="Nghe lại"
            disabled={!started}
            onClick={() => runScene(sceneIndex)}
          >
            <RotateCcw aria-hidden="true" size={18} />
          </button>
          <button
            type="button"
            className="button secondary ilp-icon-btn"
            aria-label="Cảnh sau"
            title="Cảnh sau"
            disabled={!started || sceneIndex >= lesson.scenes.length - 1}
            onClick={() => runScene(sceneIndex + 1)}
          >
            <ArrowRight aria-hidden="true" size={18} />
          </button>
        </div>
        <div className="ilp-ctrl-group">
          <button
            type="button"
            className="button secondary ilp-icon-btn"
            aria-label={voiceEnabled ? "Tắt giọng đọc" : "Bật giọng đọc"}
            title={voiceEnabled ? "Giọng đọc: Bật" : "Giọng đọc: Tắt"}
            onClick={toggleVoice}
          >
            {voiceEnabled ? (
              <Volume2 aria-hidden="true" size={18} />
            ) : (
              <VolumeX aria-hidden="true" size={18} />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
