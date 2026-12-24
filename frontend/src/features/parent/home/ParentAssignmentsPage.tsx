import { useMemo, useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";
import type { ParentAssignment } from "../../../types/parent";
import { dateLabel, errorMessage, parentTitle } from "../pages/parentFormat";
import { ChildGate } from "./ChildGate";
import { ArtTile } from "./LessonArt";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { firstName } from "./dates";
import { dueInfo } from "./insights";

export const KIND_LABEL: Record<string, string> = { PRACTICE: "Luyện tập", ASSESSMENT: "Bài kiểm tra" };
export const STATUS_LABEL: Record<string, string> = { ASSIGNED: "Chưa làm", IN_PROGRESS: "Đang làm", COMPLETED: "Đã xong" };
const DONE_PAGE = 6;

function TodoCard({ item }: { item: ParentAssignment }) {
  const info = dueInfo(item);
  const title = parentTitle(item.title);
  return (
    <Link className={`ph-lcard todo${info.late ? " late" : ""}`} to={`/parent/assignments/${item.assignmentId}`}
      aria-label={`${title}. ${KIND_LABEL[item.kind] ?? item.kind}. ${info.text}`}>
      <ArtTile title={title} chip={info.text} tone={info.late ? "help" : info.soon ? "soon" : "practice"} />
      <span className="ph-lbody">
        <b>{title}</b>
        <span className="ph-badges">
          <span className="ph-pill kind">{KIND_LABEL[item.kind] ?? item.kind}</span>
          <span className={`ph-pill ${item.status}`}>{STATUS_LABEL[item.status] ?? item.status}</span>
        </span>
        <small>{item.contentCount} bài tập bên trong</small>
      </span>
    </Link>
  );
}

/** Work the teacher assigned: what is still to do first, finished work below. Each item opens its own page. */
export function ParentAssignmentsPage() {
  const { child, assignments } = useChildData();
  const [doneShown, setDoneShown] = useState(DONE_PAGE);
  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const name = child ? firstName(child.fullName) : "con";
  const todo = items.filter((item) => item.status !== "COMPLETED")
    .sort((a, b) => (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity));
  const done = items.filter((item) => item.status === "COMPLETED").sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
  const late = todo.filter((item) => dueInfo(item).late);

  return (
    <ChildGate>
      <ParentPageHeader tag="BÀI ĐƯỢC GIAO" title={`Bài giáo viên giao cho ${name}`} seed={(child?.studentId ?? 0) + 2}
        count={items.length ? `${done.length}/${items.length} đã xong` : undefined} />
      {assignments.isLoading ? <p className="muted">Đang tải bài được giao…</p>
        : assignments.error ? <p role="alert">{errorMessage(assignments.error)}</p>
        : !items.length ? <section className="panel tc-empty"><CatemyMiniCatSvg variant="yellow" className="ph-empty-cat" aria-hidden="true" />
            <h2>Giáo viên chưa giao bài nào cho {name}</h2></section>
        : <>
          {late.length > 0 && <p className="ph-notice ph-late-banner" role="status">Có {late.length} bài đã đến hạn mà {name} chưa xong. Nhắc con làm giúp mình nhé.</p>}
          <section className="panel" aria-label="Bài cần làm">
            <div className="panelTitle spread"><h2><span className="sectionName">Cần làm</span></h2><span className="tv4-count">{todo.length}</span></div>
            {todo.length ? <div className="ph-lgrid">{todo.map((item) => <TodoCard key={item.assignmentId} item={item} />)}</div>
              : <p className="ph-ok"><CheckCircle2 aria-hidden="true" size={22} />{name} đã làm xong hết các bài được giao. Giỏi quá!</p>}
          </section>
          {done.length > 0 && (
            <section className="panel" aria-label="Bài đã xong">
              <div className="panelTitle spread"><h2><span className="sectionName">Đã xong</span></h2><span className="tv4-count">{done.length}</span></div>
              {done.slice(0, doneShown).map((item) => (
                <Link key={item.assignmentId} className="ph-row ph-donerow" to={`/parent/assignments/${item.assignmentId}`}>
                  <span className="ph-tick" aria-hidden="true"><CheckCircle2 size={20} /></span>
                  <div className="grow"><b>{parentTitle(item.title)}</b><small>{KIND_LABEL[item.kind] ?? item.kind} · giao ngày {dateLabel(item.assignedAt)}</small></div>
                  <ChevronRight aria-hidden="true" size={18} />
                </Link>
              ))}
              {done.length > doneShown && <div className="ph-more"><button type="button" className="link" onClick={() => setDoneShown(doneShown + DONE_PAGE)}>Xem thêm {done.length - doneShown} bài</button></div>}
            </section>
          )}
        </>}
    </ChildGate>
  );
}
