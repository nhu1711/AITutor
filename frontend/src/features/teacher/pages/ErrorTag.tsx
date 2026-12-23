import { errorTone } from "../campus/supportErrors";

/** The error label as a coloured pill; each error keeps the same colour everywhere. */
export function ErrorTag({ code, name }: { code: string; name: string }) {
  const tone = errorTone(code);
  return <span className="tv4-error-tag" style={{ background: tone.bg, color: tone.fg }}>{name}</span>;
}
