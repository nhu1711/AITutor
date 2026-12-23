import type { ReactNode } from "react";
import { TeacherPageHeader } from "./TeacherPageHeader";

/** Page heading shared by the campus pages: Student-style title bar (the V4 sticker art is no longer used). */
export function CampusHeading({ title, text, action }: {
  title: string; sticker?: string; text?: string; action?: ReactNode;
}) {
  return <>
    <TeacherPageHeader title={title} seed={title.length} action={action} />
    {text && <p className="tv4-sub">{text}</p>}
  </>;
}
