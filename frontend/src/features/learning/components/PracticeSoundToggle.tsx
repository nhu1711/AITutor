import { Volume2, VolumeX } from "lucide-react";

export function PracticeSoundToggle({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <button
      className="exercise-sound-toggle"
      type="button"
      aria-pressed={enabled}
      aria-label={enabled ? "Tắt âm thanh luyện tập" : "Bật âm thanh luyện tập"}
      onClick={() => onChange(!enabled)}
    >
      {enabled ? (
        <Volume2 aria-hidden="true" size={18} />
      ) : (
        <VolumeX aria-hidden="true" size={18} />
      )}
      {enabled ? "Âm thanh: Bật" : "Âm thanh: Tắt"}
    </button>
  );
}
