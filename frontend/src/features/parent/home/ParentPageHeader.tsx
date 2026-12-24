import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useNavigationType } from "react-router-dom";
import { CatemyMiniCatSvg, type MiniCatVariant } from "../../../components/ui/CatemyMascot";

const CATS: MiniCatVariant[] = ["yellow", "catemy", "orange", "blue", "pinkpatch", "black"];

/** Big "back" button for detail pages. Goes back to where the parent came from; opened directly, it goes to the list. */
function BackButton({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();
  const cameFromInside = useNavigationType() === "PUSH";
  return (
    <div className="ph-backbar">
      <Link className="ph-backbtn" to={to} onClick={(event) => {
        if (cameFromInside && !event.metaKey && !event.ctrlKey && !event.shiftKey) { event.preventDefault(); navigate(-1); }
      }}><ArrowLeft aria-hidden="true" size={18} />Quay lại<span>{label}</span></Link>
    </div>
  );
}

/** White title bar in the Student "CHỦ ĐỀ" style (same markup/classes as the Teacher header). */
export function ParentPageHeader({ tag, title, count, action, seed = 0, back }: {
  tag: string; title: string; count?: string; action?: ReactNode; seed?: number; back?: { to: string; label: string };
}) {
  return (
    <>
    {back && <BackButton {...back} />}
    <header className="tv4-header ph-header">
      <CatemyMiniCatSvg variant={CATS[Math.abs(seed) % CATS.length]} className="tv4-cat tv4-cat--lg" aria-hidden="true" />
      <div className="tv4-header-copy">
        <span className="tv4-tag">{tag}</span><h1>{title}</h1>
      </div>
      {count && <span className="tv4-count">{count}</span>}
      {action && <div className="tv4-header-action">{action}</div>}
    </header>
    </>
  );
}
