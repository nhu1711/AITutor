import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import "./parent.css";

export { ParentDashboardPage } from "./ParentDashboardPage";
export { ParentAccountPage } from "./ParentAccountPage";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Không thể tải dữ liệu.";
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleString("vi-VN") : "Chưa có";

export function StudentParentLinkPage() {
  const [issued, setIssued] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState("");
  const mutation = useMutation({ mutationFn: parentApi.issueCode,
    onSuccess: (code) => { setIssued(code); setError(""); },
    onError: (reason) => setError(errorMessage(reason)) });
  return <section className="parent-shell card">
    <h1>Liên kết với phụ huynh</h1>
    <p>Em chỉ chia sẻ mã này với phụ huynh của mình. Mã dùng một lần và hết hạn sau 15 phút.</p>
    <button className="button" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
      {mutation.isPending ? "Đang tạo mã…" : "Tạo mã liên kết"}
    </button>
    {error && <p role="alert">{error}</p>}
    {issued && <div className="parent-code" role="status">
      <strong>{issued.code}</strong>
      <span>Hết hạn: {dateLabel(issued.expiresAt)}</span>
    </div>}
    <Link to="/student">Quay lại trang học</Link>
  </section>;
}
