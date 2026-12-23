import type { ReactNode } from "react";
import { CatemyMiniCatSvg, type MiniCatVariant } from "../../../components/ui/CatemyMascot";

const CATS: MiniCatVariant[] = ["orange", "catemy", "yellow", "blue", "black", "pinkpatch"];

/** Same cat badges Student uses on its cards; the variant is picked from a stable id. */
export function TeacherCat({ seed = 0, className = "tv4-cat" }: { seed?: number; className?: string }) {
  return <CatemyMiniCatSvg variant={CATS[Math.abs(seed) % CATS.length]} className={className} aria-hidden="true" />;
}

/** White title bar in the Student "CHỦ ĐỀ" style: cat badge, small tag, title and one action. */
export function TeacherPageHeader({ tag, title, count, action, seed = 1 }: {
  tag?: string; title: string; count?: string; action?: ReactNode; seed?: number;
}) {
  return (
    <header className="tv4-header">
      <TeacherCat seed={seed} className="tv4-cat tv4-cat--lg" />
      <div className="tv4-header-copy">{tag && <span className="tv4-tag">{tag}</span>}<h1>{title}</h1></div>
      {count && <span className="tv4-count">{count}</span>}
      {action && <div className="tv4-header-action">{action}</div>}
    </header>
  );
}
