function pickVietnameseVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const viVoices = voices.filter((item) => item.lang.toLowerCase().startsWith("vi"));
  if (viVoices.length === 0) return undefined;

  return (
    viVoices.find((v) => /hoaimy/i.test(v.name) && /natural/i.test(v.name)) ??
    viVoices.find((v) => /hoaimy/i.test(v.name)) ??
    viVoices.find((v) => /natural|google/i.test(v.name)) ??
    viVoices[0]
  );
}

/** Speak a single utterance at a time; return false if the browser lacks TTS. */
export function speakVietnamese(text: string): boolean {
  if (
    !("speechSynthesis" in window) ||
    !window.speechSynthesis ||
    typeof SpeechSynthesisUtterance === "undefined"
  )
    return false;
  const speech = window.speechSynthesis;
  speech.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "vi-VN";
  utterance.rate = 0.96;
  const voice = pickVietnameseVoice(speech.getVoices());
  if (voice) utterance.voice = voice;
  speech.speak(utterance);
  return true;
}

export function stopVietnameseSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis?.cancel();
}

export function hasVietnameseVoice(): boolean {
  return Boolean(window.speechSynthesis?.getVoices().some((voice) => voice.lang.toLowerCase().startsWith("vi")));
}
