import { useMemo } from "react";
import { CheckCircle2, ClipboardCheck, RotateCcw, Sparkles, type LucideIcon } from "lucide-react";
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
import { artSlots, groupWorkByTopic, lessonCat, WORK_KINDS, WORK_LABEL, workKind, type ArtSlots, type WorkKind } from "./learning";

/** "Kiểm tra", "Luyện tập" or "Ôn tập" (practice the teacher made from the child's mistakes). */
export const assignmentLabel = (item: { kind: string; review?: boolean }) => WORK_LABEL[workKind(item)];
export const STATUS_LABEL: Record<string, string> = { ASSIGNED: "Chưa làm", IN_PROGRESS: "Đang làm", COMPLETED: "Đã xong" };

const FRAME_ICON: Record<WorkKind, LucideIcon> = { ASSESSMENT: ClipboardCheck, PRACTICE: Sparkles, REVIEW: RotateCcw };
const FRAME_HINT: Record<WorkKind, string> = {
  ASSESSMENT: "Bài kiểm tra để cô xem con hiểu đến đâu",
  PRACTICE: "Bài luyện tập cô giao cho cả lớp",
  REVIEW: "Bài ôn riêng cho con, làm lại những câu con còn sai",
};

function WorkCard({ item, slots, done }: { item: ParentAssignment; slots: ArtSlots; done?: boolean }) {
  const info = dueInfo(item);
  const title = parentTitle(item.title);
  const label = assignmentLabel(item);
  const chip = done ? "Đã xong" : info.text;
  return (
    <Link className={`ph-lcard ph-work ph-work--${workKind(item).toLowerCase()}${done ? " done" : ""}${!done && info.late ? " late" : ""}`} to={`/parent/assignments/${item.assignmentId}`}
      aria-label={`${title}. ${label}. ${chip}`}>
      <ArtTile slot={slots.lessonSlot(item.topicName, item.lessonTitle)} lesson={Boolean(item.lessonTitle)}
        chip={chip} tone={done ? "great" : info.late ? "help" : info.soon ? "soon" : "practice"} />
      <span className="ph-lbody">
        <b>{title}</b>
        <span className="ph-badges">
          <span className={`ph-pill kind kind-${workKind(item).toLowerCase()}`}>{label}</span>
          {!done && <span className={`ph-pill ${item.status}`}>{STATUS_LABEL[item.status] ?? item.status}</span>}
        </span>
        <small>{done ? `Giao ngày ${dateLabel(item.assignedAt)}` : `${item.contentCount} bài tập bên trong`}{item.lessonTitle ? ` · ${parentTitle(item.lessonTitle)}` : ""}</small>
      </span>
    </Link>
  );
}

/** One frame of finished work (tests, practice or review), its cards grouped under the topic they belong to. */
function DoneFrame({ kind, items, slots }: { kind: WorkKind; items: ParentAssignment[]; slots: ArtSlots }) {
  const Icon = FRAME_ICON[kind];
  const topics = useMemo(() => groupWorkByTopic(items), [items]);
  return (
    <section className={`panel ph-frame ph-frame--${kind.toLowerCase()}`} aria-label={`${WORK_LABEL[kind]} đã xong`}>
      <header className="ph-frame-head">
        <i className="ph-frame-ico" aria-hidden="true"><Icon size={22} /></i>
        <span><h2>{WORK_LABEL[kind]}</h2><small>{FRAME_HINT[kind]}</small></span>
        <span className="tv4-count">{items.length}</span>
      </header>
      {topics.map((topic) => {
        const slot = slots.topicSlot(topic.raw);
        return (
          <div className="ph-worktopic" key={topic.name} role="group" aria-label={`Chủ đề ${topic.name}`}>
            <h3><CatemyMiniCatSvg variant={lessonCat({ topic: slot.topic, lesson: -1 })} className="ph-worktopic-cat" aria-hidden="true" />
              <span><small>Chủ đề</small>{topic.name}</span></h3>
            <div className="ph-lgrid ph-lgrid-sm">{topic.items.map((item) => <WorkCard key={item.assignmentId} item={item} slots={slots} done />)}</div>
          </div>
        );
      })}
    </section>
  );
}

/** Work the teacher assigned: what is still to do first, then the finished work in frames for tests, practice and review. */
export function ParentAssignmentsPage() {
  const { child, assignments, progress } = useChildData();
  const items = useMemo(() => assignments.data ?? [], [assignments.data]);
  const slots = useMemo(() => artSlots(progress.data?.skills ?? []), [progress.data]);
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
            {todo.length ? <div className="ph-lgrid">{todo.map((item) => <WorkCard key={item.assignmentId} item={item} slots={slots} />)}</div>
              : <p className="ph-ok"><CheckCircle2 aria-hidden="true" size={22} />{name} đã làm xong hết các bài được giao. Giỏi quá!</p>}
          </section>
          {WORK_KINDS.map((kind) => {
            const ofKind = done.filter((item) => workKind(item) === kind);
            return ofKind.length ? <DoneFrame key={kind} kind={kind} items={ofKind} slots={slots} /> : null;
          })}
        </>}
    </ChildGate>
  );
}
