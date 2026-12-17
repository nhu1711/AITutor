import type { ReactNode } from "react";
import { Sticker } from "./Sticker";

/** Page heading from the V4 design (.subhead): illustration, title, one action. */
export function CampusHeading({ title, sticker, text, action }: {
  title: string; sticker: string; text?: string; action?: ReactNode;
}) {
  return (
    <div className="subhead spread">
      <div>
        <h2><Sticker name={sticker} />{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {action && <div className="flex">{action}</div>}
    </div>
  );
}
