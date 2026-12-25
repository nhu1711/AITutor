import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import { dateLabel, dateTimeLabel, parentTitle } from "../pages/parentFormat";
import { assignmentLabel, STATUS_LABEL } from "./ParentAssignmentsPage";
import { ChildGate } from "./ChildGate";
import { ArtTile } from "./LessonArt";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { firstName } from "./dates";
import { dueInfo } from "./insights";
import { artSlots } from "./learning";

/** One assigned piece of work: when it is due, how the child did, and what is inside. */
export function ParentAssignmentPage() {
  const { assignmentId = "" } = useParams();
  const { studentId, child, progress } = useChildData();
  const id = Number(assignmentId);
  const detail = useQuery({
    queryKey: ["parent", "assignment-detail", studentId, id],
    queryFn: () => parentApi.assignmentDetail(studentId ?? 0, id), enabled: studentId !== null && Number.isInteger(id) && id > 0, retry: false,
  });
  const name = child ? firstName(child.fullName) : "con";
  const slots = useMemo(() => artSlots(progress.data?.skills ?? []), [progress.data]);
  const d = detail.data;
  const info = d ? dueInfo(d) : null;
  const title = d ? parentTitle(d.title) : "Bài được giao";
  const assessment = d?.kind === "ASSESSMENT";
  const repeated = new Set((d?.contentTitles ?? []).filter((content, index, all) => all.indexOf(content) !== index));
  const hasResult = d ? (assessment ? d.assessmentTotal !== null : d.practiceAttempts > 0) : false;

  return (
    <ChildGate>
      <ParentPageHeader tag={d ? assignmentLabel(d).toUpperCase() : "BÀI ĐƯỢC GIAO"} title={title} seed={(child?.studentId ?? 0) + 2}
        back={{ to: "/parent/assignments", label: `Bài được giao cho ${name}` }} />
      {detail.isLoading ? <p className="muted">Đang tải…</p> : detail.error ? <section className="panel tc-empty" role="alert"><h2>Không tìm thấy bài được giao này</h2><p>Bài có thể đã bị thu hồi, hoặc không thuộc về {name}.</p></section> : d && info && <>
        {d.status !== "COMPLETED" && info.late && <p className="ph-notice ph-late-banner" role="status">Bài này đã đến hạn mà {name} chưa xong. Nhắc con làm giúp mình nhé.</p>}
        <section className="ph-feature" aria-label="Tình hình bài giao">
          <div className="ph-feature-copy ph-lesson-copy">
            <ArtTile slot={slots.lessonSlot(d.topicName, d.lessonTitle)} lesson={Boolean(d.lessonTitle)} chip={STATUS_LABEL[d.status] ?? d.status} tone={d.status === "COMPLETED" ? "great" : d.status === "IN_PROGRESS" ? "soon" : "help"} />
            <dl className="ph-facts">
              {d.topicName && <div><dt>Chủ đề</dt><dd>{parentTitle(d.topicName)}{d.lessonTitle ? ` · ${parentTitle(d.lessonTitle)}` : ""}</dd></div>}
              <div><dt>Giao ngày</dt><dd>{dateLabel(d.assignedAt)}</dd></div>
              <div><dt>Hạn làm</dt><dd>{d.dueAt ? new Date(d.dueAt).toLocaleString("vi-VN", { weekday: "long", day: "numeric", month: "long" }) : "Không đặt hạn"}</dd></div>
              {d.completedAt && <div><dt>{name} nộp lúc</dt><dd>{dateTimeLabel(d.completedAt)}</dd></div>}
            </dl>
          </div>
          <div className="ph-feature-days">
            <strong>{assessment ? (d.assessmentTotal === null ? "–" : <>{d.assessmentCorrect}<small>/{d.assessmentTotal}</small></>)
              : (hasResult ? <>{d.practiceCorrect}<small>/{d.practiceAttempts}</small></> : "–")}</strong>
            <span>{!hasResult ? "chưa có kết quả" : assessment ? "câu đúng" : "lượt luyện tập đúng"}</span>
          </div>
        </section>
        {d.contentTitles.length > 0 && (
          <section className="panel" aria-label="Nội dung trong bài">
            <div className="panelTitle"><h2><span className="sectionName">Trong bài có {d.contentTitles.length} bài tập</span></h2></div>
            <ul className="ph-content-grid">
              {d.contentTitles.map((content, index) => (
                <li key={`${index}-${content}`}><ArtTile slot={slots.topicSlot(d.topicName)} /><b>{parentTitle(content)}{repeated.has(content) ? ` · bài ${index + 1}` : ""}</b></li>
              ))}
            </ul>
          </section>
        )}
      </>}
    </ChildGate>
  );
}
