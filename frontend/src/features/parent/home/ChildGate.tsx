import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { errorMessage } from "../pages/parentFormat";
import { useParentHome } from "./ParentHomeContext";

/** Shows loading, error or "link a child first" until a linked child is selected. */
export function ChildGate({ children }: PropsWithChildren) {
  const { childrenLoading, childrenError, children: list, child } = useParentHome();
  if (childrenLoading) return <p className="muted">Đang tải…</p>;
  if (childrenError) return <p role="alert">{errorMessage(childrenError)}</p>;
  if (!list.length) {
    return (
      <section className="panel tc-empty">
        <Sticker name="kids" />
        <h2>Chưa có tài khoản học sinh được liên kết</h2>
        <Link className="btn primary" to="/parent/link">Liên kết con</Link>
      </section>
    );
  }
  if (!child) return null;
  return <>{children}</>;
}
