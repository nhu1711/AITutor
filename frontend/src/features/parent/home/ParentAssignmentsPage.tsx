import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sticker } from "../../teacher/campus/Sticker";
import { BookOpen } from "lucide-react";
import { parentApi } from "../api/parentApi";
import { dateLabel, dateTimeLabel, errorMessage, parentTitle } from "../pages/parentFormat";
import type { ParentAssignment } from "../../../types/parent";
import { ChildGate } from "./ChildGate";
import { useCatLine, useChildData } from "./ParentHomeContext";
import { Donut } from "./charts";
import { dueInfo } from "./insights";

const COLUMNS = [
  { status: "ASSIGNED", label: "Chưa làm", color: "#ff7a66" },
  { status: "IN_PROGRESS", label: "Đang làm", color: "#ffc53d" },
  { status: "COMPLETED", label: "Đã xong", color: "#2fb47c" },
] as const;
const KIND: Record<string, string> = { PRACTICE: "Luyện tập", ASSESSMENT: "Đánh giá" };
const PAGE = 5;

function Detail({ studentId, item }: { studentId: number; item: ParentAssignment }) {
  const detail = useQuery({
    queryKey: ["parent", "assignment-detail", studentId, item.assignmentId],
    queryFn: () => parentApi.assignmentDetail(studentId, item.assignmentId),
  });
  const d = detail.data;
  const result = !d ? "…" : d.kind === "ASSESSMENT"
    ? (d.assessmentTotal === null ? "Chưa có kết quả" : `Đúng ${d.assessmentCorrect}/${d.assessmentTotal} câu`)
    : (d.practiceAttempts ? `Đúng ${d.practiceCorrect}/${d.practiceAttempts} lượt luyện tập` : "Chưa nộp lượt nào");
  return (
    <section className="panel" style={{ marginTop: 20 }} aria-label={`Chi tiết ${parentTitle(item.title)}`}>
      <div className="panelTitle spread">
        <h2><span className="sectionName"><Sticker name={item.kind === "ASSESSMENT" ? "grade" : "plus"} />{parentTitle(item.title)}</span></h2>
        <span className={`ph-pill ${item.status}`}>{COLUMNS.find((c) => c.status === item.status)?.label ?? item.status}</span>
      </div>
      {detail.error ? <p role="alert">{errorMessage(detail.error)}</p> : (
        <>
          <dl className="ph-facts">
            <div><dt>Giao ngày</dt><dd>{dateLabel(item.assignedAt)}</dd></div>
            <div><dt>Hạn</dt><dd>{item.dueAt ? new Date(item.dueAt).toLocaleString("vi-VN", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Không đặt hạn"}</dd></div>
            <div><dt>{d?.completedAt ? `Nộp lúc ${dateTimeLabel(d.completedAt)}` : "Kết quả hiện tại"}</dt><dd>{result}</dd></div>
          </dl>
          {item.status === "COMPLETED" && <p className="ph-note">“Đã xong” nghĩa là con đã nộp bài, không đồng nghĩa con làm đúng hết.</p>}
          {!!d?.contentTitles.length && <ul className="ph-content-list" aria-label="Nội dung trong bài">
            {d.contentTitles.map((title) => <li key={title}><BookOpen size={18} aria-hidden="true" />{parentTitle(title)}</li>)}
          </ul>}
        </>
      )}
    </section>
  );
}

export function ParentAssignmentsPage() {
  const { studentId, assignments, child } = useChildData();
  const [openId, setOpenId] = useState<number | null>(null);
  const [shown, setShown] = useState<Record<string, number>>({});
  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const byStatus = (status: string) => items.filter((item) => item.status === status)
    .sort((a, b) => status === "COMPLETED"
      ? b.assignedAt.localeCompare(a.assignedAt)
      : (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity));
  const done = byStatus("COMPLETED").length;
  const late = items.filter((item) => item.status !== "COMPLETED" && dueInfo(item).late);
  const open = items.find((item) => item.assignmentId === openId);
  const name = child?.fullName.trim().split(/\s+/).slice(-1)[0] ?? "con";
  useCatLine(assignments.data ? (late.length ? `Có ${late.length} bài đến hạn. Nhắc ${name} làm giúp mình nhé!`
    : items.length ? `${name} đã xong ${done}/${items.length} bài, giỏi quá!` : "Chưa có bài nào được giao.") : null);

  return (
    <ChildGate>
      {assignments.isLoading ? <p className="muted">Đang tải bài được giao…</p>
        : assignments.error ? <p role="alert">{errorMessage(assignments.error)}</p>
        : !items.length ? <section className="panel tc-empty"><Sticker name="tasks" /><h2>Giáo viên chưa giao bài nào cho con</h2></section>
        : <>
          <div className="ph-grid side">
            <section className="panel">
              <div className="panelTitle"><h2><span className="sectionName"><Sticker name="tasks" />Tổng hợp</span></h2></div>
              <Donut center={`${done}/${items.length}`} caption="đã xong" size={150}
                slices={COLUMNS.slice().reverse().map((col) => ({ label: col.label, value: byStatus(col.status).length, color: col.color }))}
                footer={late.length ? `${late.length} bài đã đến hạn mà chưa xong` : undefined} />
            </section>
            <div className="ph-kanban">
              {COLUMNS.map((col) => {
                const list = byStatus(col.status);
                const limit = shown[col.status] ?? PAGE;
                return (
                  <div className="ph-colbox" key={col.status}>
                    <h3><span className={`ph-pill ${col.status}`}>{col.label}</span><em>{list.length}</em></h3>
                    {!list.length && <p className="ph-note" style={{ padding: "10px 2px" }}>Không có bài.</p>}
                    {list.slice(0, limit).map((item) => {
                      const info = dueInfo(item);
                      return (
                        <button type="button" key={item.assignmentId} className="ph-acard" aria-expanded={openId === item.assignmentId}
                          onClick={() => setOpenId(openId === item.assignmentId ? null : item.assignmentId)}>
                          <h4>{parentTitle(item.title)}</h4>
                          <span className="ph-pill kind">{KIND[item.kind] ?? item.kind}</span>
                          <span className="meta">
                            <span className={info.late ? "is-late" : info.soon ? "is-soon" : ""}>{info.text}</span>
                            <span>{item.contentCount} nội dung</span>
                          </span>
                        </button>
                      );
                    })}
                    {list.length > limit && (
                      <div className="ph-more"><button type="button" className="link"
                        onClick={() => setShown({ ...shown, [col.status]: limit + PAGE })}>Xem thêm {list.length - limit}</button></div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {open && studentId !== null && <Detail key={open.assignmentId} studentId={studentId} item={open} />}
        </>}
    </ChildGate>
  );
}
