import { sticker } from "./art.js";

/** One of the hand-drawn stickers from the V4 design (static SVG markup, no user data). */
export function Sticker({ name, className = "" }: { name: string; className?: string }) {
  return <span className={`tc-sticker ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sticker(name) }} />;
}
