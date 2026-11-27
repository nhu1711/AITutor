import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "catemy-practice-sound-enabled";

function storedSetting() {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === null ? true : stored === "true";
}

function playTone(
  context: AudioContext,
  frequency: number,
  duration: number,
  volume: number,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, context.currentTime);
  gain.gain.setValueAtTime(0.0001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    context.currentTime + duration,
  );
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + duration);
}

export function usePracticeSound() {
  const [enabled, setEnabled] = useState(storedSetting);
  const audioContextRef = useRef<AudioContext | undefined>(undefined);

  const getAudioContext = useCallback(() => {
    if (audioContextRef.current) {
      void audioContextRef.current.resume();
      return audioContextRef.current;
    }
    const AudioContextConstructor =
      window.AudioContext ??
      (
        window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextConstructor) return undefined;
    const context = new AudioContextConstructor();
    audioContextRef.current = context;
    void context.resume();
    return context;
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, String(enabled));
  }, [enabled]);

  useEffect(
    () => () => {
      void audioContextRef.current?.close();
    },
    [],
  );

  const playDrop = useCallback(() => {
    if (!enabled) return;
    const context = getAudioContext();
    if (context) playTone(context, 420, 0.1, 0.05);
  }, [enabled, getAudioContext]);

  const playListeningCue = useCallback((state: "start" | "end") => {
    if (!enabled) return;
    const context = getAudioContext();
    if (context) playTone(context, state === "start" ? 880 : 580, 0.12, 0.035);
  }, [enabled, getAudioContext]);

  return {
    enabled,
    setEnabled,
    prepare: getAudioContext,
    playDrop,
    playListeningCue,
  };
}
