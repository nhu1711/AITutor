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
  const voice = speech
    .getVoices()
    .find((item) => item.lang.toLowerCase().startsWith("vi"));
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
