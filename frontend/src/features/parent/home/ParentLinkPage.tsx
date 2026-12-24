import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Unlink } from "lucide-react";
import { Link } from "react-router-dom";
import { Sticker } from "../../teacher/campus/Sticker";
import { ConfirmDialog } from "../../teacher-parent/components";
import { parentApi } from "../api/parentApi";
import { dateLabel, errorMessage, parentGradeName } from "../pages/parentFormat";
import type { ParentChild } from "../../../types/parent";
import { useParentHome } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { initial } from "./dates";

/** UC-19: link a child with the one-time code the child creates, or remove a link. */
export function ParentLinkPage() {
  const cache = useQueryClient();
  const { children, childrenLoading, childrenError, selectChild } = useParentHome();
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [justLinked, setJustLinked] = useState(false);
  const [unlinking, setUnlinking] = useState<ParentChild | null>(null);

  const link = useMutation({
    mutationFn: parentApi.link,
    onSuccess: async (linked) => {
      setNotice(`${linked.fullName} đã được liên kết.`);
      setJustLinked(true);
      setCode("");
      await cache.invalidateQueries({ queryKey: ["parent", "children"] });
      selectChild(linked.studentId);
    },
    onError: (reason) => { setJustLinked(false); setNotice(errorMessage(reason)); },
  });
  const unlink = useMutation({
    mutationFn: parentApi.unlink,
    onSuccess: async () => {
      setJustLinked(false);
      setNotice("Đã hủy liên kết. Lịch sử học tập của con vẫn được giữ nguyên.");
      setUnlinking(null);
      await cache.invalidateQueries({ queryKey: ["parent", "children"] });
    },
    onError: (reason) => { setUnlinking(null); setNotice(errorMessage(reason)); },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    link.mutate(code.trim());
  }

  return (
    <div className="tc-stack">
      <ParentPageHeader tag="GIA ĐÌNH" title="Liên kết con" seed={4} count={children.length ? `${children.length} con` : undefined} />
      {notice && <p role="status" className="ph-notice">{notice}{justLinked && <> <Link className="link" to="/parent">Xem việc học của con</Link></>}</p>}
      <section className="panel" aria-labelledby="ph-link-title">
        <div className="panelTitle"><h2 id="ph-link-title"><span className="sectionName"><Link2 aria-hidden="true" size={22} />Liên kết tài khoản của con</span></h2></div>
        <p className="ph-note" style={{ marginBottom: 12 }}>Mã do con tạo trong mục Liên kết phụ huynh, dùng một lần, hết hạn sau 15 phút.</p>
        <form className="ph-linkform" onSubmit={submit}>
          <label htmlFor="parent-link-code">Mã liên kết
            <input id="parent-link-code" value={code} onChange={(event) => setCode(event.target.value)} maxLength={43}
              required autoComplete="one-time-code" placeholder="Dán mã con gửi vào đây" />
          </label>
          <button className="btn primary" disabled={link.isPending}>{link.isPending ? "Đang liên kết…" : "Liên kết"}</button>
        </form>
      </section>

      <section className="panel" aria-labelledby="ph-kids-title">
        <div className="panelTitle"><h2 id="ph-kids-title"><span className="sectionName"><Sticker name="kids" />Con đã liên kết</span></h2></div>
        {childrenLoading ? <p className="muted">Đang tải…</p> : childrenError ? <p role="alert">{errorMessage(childrenError)}</p>
          : !children.length ? <p className="ph-empty">Chưa có tài khoản học sinh được liên kết.</p>
          : children.map((child) => (
            <div className="ph-row" key={child.studentId}>
              <span className="avatar gold" aria-hidden="true">{initial(child.fullName)}</span>
            <div className="grow"><b>{child.fullName}</b><small>{parentGradeName(child.gradeName)} · Liên kết ngày {dateLabel(child.linkedAt)}</small>
              {child.gradeName === "Chưa gán khối" && <small className="ph-grade-note">Nếu con đã vào lớp, vui lòng nhờ giáo viên cập nhật khối lớp.</small>}
            </div>
              <button type="button" className="btn end" onClick={() => setUnlinking(child)} disabled={unlink.isPending}>
                <Unlink aria-hidden="true" size={16} />Hủy liên kết
              </button>
            </div>
          ))}
      </section>

      <ConfirmDialog open={unlinking !== null} title={`Hủy liên kết với ${unlinking?.fullName ?? "học sinh"}?`}
        confirmLabel="Hủy liên kết" tone="danger" busy={unlink.isPending}
        onCancel={() => setUnlinking(null)} onConfirm={() => { if (unlinking) unlink.mutate(unlinking.studentId); }}>
        Bạn sẽ không xem được tiến độ của con nữa. Lịch sử học tập của con vẫn được giữ nguyên.
      </ConfirmDialog>
    </div>
  );
}
