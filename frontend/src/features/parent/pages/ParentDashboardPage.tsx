import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, CalendarClock, Clock3, Lightbulb, Link2, Sparkles, Target, UserPlus } from "lucide-react";
import { ParentLayout } from "../../../components/layout/Layouts";
import { ConfirmDialog, DateRangeFilter, MasteryBadge, StatCard } from "../../teacher-parent/components";
import { parentApi } from "../api/parentApi";
import type { ParentActivity, ParentChild, ParentSkillProgress } from "../../../types/parent";
import {
  DATE_RANGE_ERROR, dateLabel, dateTimeLabel, durationLabel, errorMessage, invalidDateRange, isOverdue,
  kindLabel, statusLabel,
} from "./parentFormat";
import "./parentDashboard.css";

type Tab = "progress" | "assignments";

const initials = (name: string) => name.trim().split(/\s+/).slice(-1)[0]?.charAt(0).toUpperCase() || "?";

/** Skills to look at first: current Mastery still developing, or activity recorded without Mastery yet. */
function needsAttention(skill: ParentSkillProgress) {
  return skill.masteryLevel === "DEVELOPING"
    || (skill.masteryLevel === "NOT_STARTED" && (skill.practiceAttempts > 0 || skill.completedAssessments > 0));
}

function ActivityRow({ activity }: { activity: ParentActivity }) {
  const practice = activity.kind === "PRACTICE";
  return (
    <li className="pp-activity">
      <span className={`pp-dot ${practice ? "is-practice" : "is-assessment"}`} aria-hidden="true" />
      <div>
        <strong>{activity.title}</strong>
        <small>
          {kindLabel(activity.kind)} · {dateTimeLabel(activity.occurredAt)}
          {activity.hintCount > 0 && ` · ${activity.hintCount} gợi ý`}
          {activity.aiSupportCount > 0 && ` (${activity.aiSupportCount} từ trợ lý AI)`}
        </small>
      </div>
      <span className="pp-activity-result">
        {practice
          ? (activity.correct === null ? "Chưa chấm" : activity.correct ? "Đúng" : "Chưa đúng")
          : activity.totalCount === null ? "Chưa có kết quả" : `${activity.correctCount}/${activity.totalCount} câu`}
      </span>
    </li>
  );
}

function SkillHistoryPanel({ studentId, skill, from, to, onClose }: {
  studentId: number; skill: ParentSkillProgress; from: string; to: string; onClose: () => void;
}) {
  const history = useQuery({
    queryKey: ["parent", "skill-history", studentId, skill.skillCode, from, to],
    queryFn: () => parentApi.skillHistory(studentId, skill.skillCode, from || undefined, to || undefined),
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="pp-drawer-backdrop" onClick={onClose}>
      <aside className="pp-drawer" role="dialog" aria-modal="true" aria-labelledby="pp-history-title"
        onClick={(event) => event.stopPropagation()}>
        <header className="pp-drawer-head">
          <div>
            <p className="pp-eyebrow">Lịch sử kỹ năng</p>
            <h2 id="pp-history-title">{skill.skillName}</h2>
          </div>
          <button type="button" className="tp-btn is-ghost" onClick={onClose}>Đóng</button>
        </header>
        {history.isLoading ? <p>Đang tải lịch sử…</p> : history.error
          ? <p role="alert">{errorMessage(history.error)}</p> : history.data && <>
            <p className="pp-muted">
              {dateLabel(history.data.from)} – {dateLabel(history.data.to)} · Mức hiện tại:{" "}
              <MasteryBadge level={history.data.currentMasteryLevel} current />
            </p>
            <section>
              <h3>Mức thành thạo đã ghi nhận</h3>
              {!history.data.masteryHistory.length
                ? <p className="pp-empty">Chưa có bài đánh giá hoàn thành trong khoảng này, nên chưa có mức thành thạo được ghi lại.</p>
                : <ol className="pp-timeline">{history.data.masteryHistory.map((point) => (
                  <li key={point.sessionId}>
                    <time dateTime={point.completedAt}>{dateTimeLabel(point.completedAt)}</time>
                    <MasteryBadge level={point.masteryLevel} />
                    <span>Đúng {point.correctCount}/{point.questionCount} câu</span>
                  </li>
                ))}</ol>}
              <p className="pp-note">Mỗi mức được ghi lại khi con hoàn thành một bài đánh giá; hệ thống không suy đoán mức của những ngày khác.</p>
            </section>
            <section>
              <h3>Bài đánh giá ({history.data.assessments.length})</h3>
              {!history.data.assessments.length ? <p className="pp-empty">Chưa có bài đánh giá.</p>
                : <ul className="pp-activities">{history.data.assessments.map((activity) =>
                  <ActivityRow key={`a-${activity.activityId}`} activity={activity} />)}</ul>}
            </section>
            <section>
              <h3>Luyện tập ({history.data.practice.length})</h3>
              {!history.data.practice.length ? <p className="pp-empty">Chưa có lượt luyện tập.</p>
                : <ul className="pp-activities">{history.data.practice.slice(0, 40).map((activity) =>
                  <ActivityRow key={`p-${activity.activityId}`} activity={activity} />)}</ul>}
            </section>
          </>}
      </aside>
    </div>
  );
}

function AssignmentDetails({ studentId, assignmentId }: { studentId: number; assignmentId: number }) {
  const [open, setOpen] = useState(false);
  const detail = useQuery({ queryKey: ["parent", "assignment-detail", studentId, assignmentId],
    queryFn: () => parentApi.assignmentDetail(studentId, assignmentId), enabled: open });
  return (
    <details className="pp-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Xem chi tiết</summary>
      {open && (detail.isLoading ? <p>Đang tải chi tiết…</p> : detail.error
        ? <p role="alert">{errorMessage(detail.error)}</p> : detail.data && <div className="pp-details-body">
          <p>Nội dung: {detail.data.contentTitles.join(", ") || "Chưa có nội dung"}</p>
          {detail.data.completedAt && <p>Hoàn thành lúc {dateTimeLabel(detail.data.completedAt)}</p>}
          {detail.data.status === "COMPLETED" ? <p className="pp-result">
            {detail.data.kind === "PRACTICE"
              ? `Luyện tập đúng ${detail.data.practiceCorrect}/${detail.data.practiceAttempts} lượt đã nộp.`
              : detail.data.assessmentTotal === null
                ? "Chưa có kết quả đánh giá hợp lệ."
                : `Đánh giá đúng ${detail.data.assessmentCorrect}/${detail.data.assessmentTotal} câu.`}
          </p> : <p>Chưa có kết quả nộp bài chính thức.</p>}
        </div>)}
    </details>
  );
}

export function ParentDashboardPage() {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("progress");
  const [code, setCode] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [range, setRange] = useState({ from: "", to: "" });
  const [notice, setNotice] = useState("");
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [historySkill, setHistorySkill] = useState<ParentSkillProgress | null>(null);
  const [assignmentKind, setAssignmentKind] = useState("ALL");
  const [assignmentStatus, setAssignmentStatus] = useState("ALL");
  const { from, to } = range;
  const dateRangeInvalid = invalidDateRange(from, to);

  const children = useQuery({ queryKey: ["parent", "children"], queryFn: parentApi.children });
  useEffect(() => {
    if (selected === null && children.data?.length) setSelected(children.data[0].studentId);
  }, [selected, children.data]);
  const child = children.data?.find((item) => item.studentId === selected);
  const progress = useQuery({ queryKey: ["parent", "progress", selected, from, to],
    queryFn: () => parentApi.progress(selected ?? 0, from || undefined, to || undefined),
    enabled: selected !== null && !dateRangeInvalid });
  const report = useQuery({ queryKey: ["parent", "report", selected, from, to],
    queryFn: () => parentApi.report(selected ?? 0, from || undefined, to || undefined),
    enabled: selected !== null && !dateRangeInvalid });
  const assignments = useQuery({ queryKey: ["parent", "assignments", selected],
    queryFn: () => parentApi.assignments(selected ?? 0), enabled: selected !== null });
  const filteredAssignments = useMemo(() => (assignments.data ?? []).filter((item) =>
    (assignmentKind === "ALL" || item.kind === assignmentKind)
    && (assignmentStatus === "ALL" || item.status === assignmentStatus)),
  [assignments.data, assignmentKind, assignmentStatus]);
  const skills = progress.data?.skills ?? [];
  const attention = skills.filter(needsAttention);

  const link = useMutation({ mutationFn: parentApi.link, onSuccess: async (linked) => {
    setNotice(`${linked.fullName} đã được liên kết.`); setCode(""); setShowLink(false); setSelected(linked.studentId);
    await cache.invalidateQueries({ queryKey: ["parent", "children"] });
  }, onError: (reason) => setNotice(errorMessage(reason)) });
  const unlink = useMutation({ mutationFn: parentApi.unlink, onSuccess: async (_result, studentId) => {
    const remaining = (cache.getQueryData<ParentChild[]>(["parent", "children"]) ?? [])
      .filter((item) => item.studentId !== studentId);
    cache.setQueryData(["parent", "children"], remaining);
    setSelected(remaining[0]?.studentId ?? null);
    setConfirmUnlink(false);
    setNotice("Đã hủy liên kết. Lịch sử học tập vẫn được giữ nguyên.");
    await cache.invalidateQueries({ queryKey: ["parent", "children"] });
  }, onError: (reason) => { setConfirmUnlink(false); setNotice(errorMessage(reason)); } });

  function submitLink(event: FormEvent) { event.preventDefault(); link.mutate(code.trim()); }
  const noChildren = !children.error && children.data?.length === 0;
  const linkOpen = showLink || noChildren;

  return (
    <ParentLayout>
      <div className="pp-page">
        <header className="pp-hero">
          <div>
            <p className="pp-eyebrow">Không gian phụ huynh</p>
            <h1>Tiến độ học tập của con</h1>
            <p className="pp-muted">Chỉ hiển thị học sinh đã liên kết bằng mã do chính học sinh tạo. Phụ huynh chỉ xem, không thay đổi bài học.</p>
          </div>
          {!noChildren && (
            <button type="button" className="tp-btn is-ghost pp-add" aria-expanded={linkOpen}
              onClick={() => setShowLink((open) => !open)}>
              <UserPlus aria-hidden="true" size={18} /> Liên kết thêm con
            </button>
          )}
        </header>

        {notice && <p role="status" className="pp-notice">{notice}</p>}

        {linkOpen && (
          <section className="pp-card pp-link" aria-labelledby="pp-link-title">
            <div className="pp-link-icon" aria-hidden="true"><Link2 size={22} /></div>
            <div className="pp-link-copy">
              <h2 id="pp-link-title">Liên kết tài khoản học sinh</h2>
              <p className="pp-muted">Nhờ con đăng nhập, vào mục <strong>Liên kết phụ huynh</strong> để tạo mã. Mã dùng một lần và hết hạn sau 15 phút.</p>
            </div>
            <form className="pp-link-form" onSubmit={submitLink}>
              <label htmlFor="parent-link-code">Mã liên kết</label>
              <input id="parent-link-code" value={code} onChange={(event) => setCode(event.target.value)}
                maxLength={43} required autoComplete="one-time-code" placeholder="Dán mã con gửi vào đây" />
              <button className="tp-btn is-primary" disabled={link.isPending}>
                {link.isPending ? "Đang liên kết…" : "Liên kết"}
              </button>
            </form>
          </section>
        )}

        {children.isLoading && <p>Đang tải danh sách…</p>}
        {children.error && <p role="alert">{errorMessage(children.error)}</p>}
        {noChildren && <p className="pp-empty">Chưa có tài khoản học sinh được liên kết.</p>}

        {!!children.data?.length && (
          <nav className="pp-children" aria-label="Danh sách con đã liên kết">
            {children.data.map((item) => (
              <button key={item.studentId} type="button" aria-pressed={selected === item.studentId}
                className={`pp-child ${selected === item.studentId ? "is-selected" : ""}`}
                onClick={() => { setSelected(item.studentId); setHistorySkill(null); }}>
                <span className="pp-avatar" aria-hidden="true">{initials(item.fullName)}</span>
                <span><strong>{item.fullName}</strong><small>{item.gradeName}</small></span>
              </button>
            ))}
          </nav>
        )}

        {selected !== null && child && <>
          <div className="pp-toolbar">
            <div className="pp-tabs" role="tablist" aria-label="Nội dung">
              <button type="button" role="tab" aria-selected={tab === "progress"} id="pp-tab-progress"
                aria-controls="pp-panel-progress" onClick={() => setTab("progress")}>Tiến độ và báo cáo</button>
              <button type="button" role="tab" aria-selected={tab === "assignments"} id="pp-tab-assignments"
                aria-controls="pp-panel-assignments" onClick={() => setTab("assignments")}>
                Bài được giao{assignments.data ? ` (${assignments.data.length})` : ""}
              </button>
            </div>
            <button type="button" className="pp-unlink" disabled={unlink.isPending} onClick={() => setConfirmUnlink(true)}>
              Hủy liên kết
            </button>
          </div>

          {tab === "progress" && (
            <div role="tabpanel" id="pp-panel-progress" aria-labelledby="pp-tab-progress" className="pp-stack">
              <section className="pp-card pp-filter">
                <DateRangeFilter legend="Báo cáo theo thời gian" from={from} to={to} onChange={setRange}
                  error={dateRangeInvalid ? DATE_RANGE_ERROR : null} />
                <p className="pp-muted">
                  {report.data ? `Đang xem ${dateLabel(report.data.from)} – ${dateLabel(report.data.to)}.` : "Mặc định 30 ngày gần nhất."}
                </p>
              </section>

              {!dateRangeInvalid && (report.isLoading ? <p>Đang tổng hợp…</p> : report.error
                ? <p role="alert">{errorMessage(report.error)}</p> : report.data && (
                  <section className="pp-kpis" aria-label="Tổng hợp">
                    <StatCard tone="brand" label="Luyện tập đúng" value={`${report.data.practiceCorrect}/${report.data.practiceAttempts}`}
                      hint={report.data.practiceAccuracyPercent === null ? "Chưa có dữ liệu" : `${report.data.practiceAccuracyPercent}% số lượt`} />
                    <StatCard label="Bài đánh giá hoàn thành" value={report.data.completedAssessments}
                      hint={report.data.assessmentAccuracyPercent === null ? "Chưa có dữ liệu" : `${report.data.assessmentAccuracyPercent}% câu đúng`} />
                    <StatCard label="Gợi ý đã dùng" value={report.data.hintUses}
                      hint={report.data.aiSupportUses ? `Trong đó ${report.data.aiSupportUses} lần hỏi trợ lý AI` : "Không dùng trợ lý AI"} />
                    <StatCard label="Bài được giao" value={`${report.data.completedWork}/${report.data.assignedWork}`} hint="Đã hoàn thành" />
                    <StatCard label="Thời gian học" value={durationLabel(report.data.studyTimeMs)}
                      hint="Từ lúc bắt đầu đến khi nộp các lượt hợp lệ" />
                  </section>
                ))}

              {!dateRangeInvalid && (progress.isLoading ? <p>Đang tải hồ sơ…</p> : progress.error
                ? <p role="alert">{errorMessage(progress.error)}</p> : progress.data && <>
                  <section className="pp-card">
                    <header className="pp-section-head">
                      <h2><Target aria-hidden="true" size={20} /> Kỹ năng cần chú ý</h2>
                      <span className="pp-muted">Dựa trên mức thành thạo hiện tại</span>
                    </header>
                    {!attention.length
                      ? <p className="pp-empty">Chưa có kỹ năng nào cần chú ý thêm.</p>
                      : <ul className="pp-attention">{attention.map((skill) => (
                        <li key={skill.skillCode}>
                          <div><strong>{skill.skillName}</strong><MasteryBadge level={skill.masteryLevel} current /></div>
                          <button type="button" className="tp-link-btn" onClick={() => setHistorySkill(skill)}>
                            Xem lịch sử
                          </button>
                        </li>
                      ))}</ul>}
                  </section>

                  <section className="pp-card">
                    <header className="pp-section-head">
                      <h2><BookOpenCheck aria-hidden="true" size={20} /> Kỹ năng</h2>
                    </header>
                    <p className="pp-note">
                      Các hoạt động trong báo cáo được lọc theo khoảng ngày; Mastery là mức hiện tại, không phải mức tại ngày cuối khoảng.
                      Lịch sử Mastery chỉ gồm các mức được ghi khi con hoàn thành bài đánh giá, hệ thống không tái dựng Mastery quá khứ từ mức hiện tại.
                    </p>
                    {!skills.length ? <p className="pp-empty">Chưa có dữ liệu kỹ năng trong khoảng thời gian này.</p>
                      : <ul className="pp-skills">{skills.map((skill) => (
                        <li key={skill.skillCode} className="pp-skill">
                          <div className="pp-skill-head">
                            <strong>{skill.skillName}</strong>
                            <MasteryBadge level={skill.masteryLevel} current />
                          </div>
                          <div className="pp-meter" role="img"
                            aria-label={`Điểm thành thạo hiện tại ${Math.round(skill.masteryScore * 100)}%`}>
                            <span style={{ width: `${Math.max(0, Math.min(100, skill.masteryScore * 100))}%` }} />
                          </div>
                          <dl className="pp-skill-stats">
                            <div><dt>Luyện tập</dt><dd>{skill.practiceCorrect}/{skill.practiceAttempts} đúng</dd></div>
                            <div><dt>Gợi ý</dt><dd>{skill.hintUses}{skill.aiSupportUses ? ` (AI ${skill.aiSupportUses})` : ""}</dd></div>
                            <div><dt>Đánh giá</dt><dd>{skill.latestAssessmentTotal === null ? `${skill.completedAssessments} bài`
                              : `${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal} câu (gần nhất)`}</dd></div>
                          </dl>
                          <button type="button" className="tp-link-btn" onClick={() => setHistorySkill(skill)}>Xem lịch sử</button>
                        </li>
                      ))}</ul>}
                  </section>

                  <div className="pp-split">
                    <section className="pp-card">
                      <header className="pp-section-head">
                        <h2><Lightbulb aria-hidden="true" size={20} /> Luyện tập có hỗ trợ</h2>
                      </header>
                      <p className="pp-note">Con được dùng gợi ý và trợ lý AI khi luyện tập.</p>
                      {(() => {
                        const list = progress.data.activities.filter((item) => item.kind === "PRACTICE");
                        return !list.length ? <p className="pp-empty">Chưa có lượt luyện tập trong khoảng này.</p>
                          : <ul className="pp-activities">{list.slice(0, 15).map((activity) =>
                            <ActivityRow key={`p-${activity.activityId}`} activity={activity} />)}</ul>;
                      })()}
                    </section>
                    <section className="pp-card">
                      <header className="pp-section-head">
                        <h2><Sparkles aria-hidden="true" size={20} /> Bài đánh giá độc lập</h2>
                      </header>
                      <p className="pp-note">Con tự làm, không có gợi ý. Đây là căn cứ để ghi nhận mức thành thạo.</p>
                      {(() => {
                        const list = progress.data.activities.filter((item) => item.kind === "ASSESSMENT");
                        return !list.length ? <p className="pp-empty">Chưa có bài đánh giá trong khoảng này.</p>
                          : <ul className="pp-activities">{list.slice(0, 15).map((activity) =>
                            <ActivityRow key={`a-${activity.activityId}`} activity={activity} />)}</ul>;
                      })()}
                    </section>
                  </div>
                </>)}
            </div>
          )}

          {tab === "assignments" && (
            <section role="tabpanel" id="pp-panel-assignments" aria-labelledby="pp-tab-assignments" className="pp-card">
              <div className="pp-filters">
                <label>Loại hoạt động<select value={assignmentKind} onChange={(event) => setAssignmentKind(event.target.value)}>
                  <option value="ALL">Tất cả</option><option value="PRACTICE">Luyện tập</option>
                  <option value="ASSESSMENT">Đánh giá</option>
                </select></label>
                <label>Trạng thái<select value={assignmentStatus} onChange={(event) => setAssignmentStatus(event.target.value)}>
                  <option value="ALL">Tất cả</option><option value="ASSIGNED">Chưa bắt đầu</option>
                  <option value="IN_PROGRESS">Đang làm</option><option value="COMPLETED">Đã hoàn thành</option>
                </select></label>
              </div>
              {assignments.isLoading ? <p>Đang tải bài được giao…</p> : assignments.error
                ? <p role="alert">{errorMessage(assignments.error)}</p>
                : !filteredAssignments.length ? <p className="pp-empty">Không có bài được giao phù hợp.</p>
                  : <ul className="pp-assignments">{filteredAssignments.map((item) => (
                    <li key={item.assignmentId} className="pp-assignment">
                      <div className="pp-assignment-head">
                        <strong>{item.title}</strong>
                        <span className={`pp-chip is-${item.status.toLowerCase()}`}>{statusLabel(item.status)}</span>
                        {isOverdue(item.dueAt, item.status) && <span className="pp-chip is-overdue">Đã quá hạn</span>}
                      </div>
                      <p className="pp-assignment-meta">
                        <span>{kindLabel(item.kind)}</span>
                        <span><CalendarClock aria-hidden="true" size={15} /> Giao {dateLabel(item.assignedAt)}</span>
                        <span><Clock3 aria-hidden="true" size={15} /> Hạn {item.dueAt ? dateTimeLabel(item.dueAt) : "không có"}</span>
                      </p>
                      <AssignmentDetails studentId={selected} assignmentId={item.assignmentId} />
                    </li>
                  ))}</ul>}
            </section>
          )}
        </>}

        <ConfirmDialog open={confirmUnlink} title={`Hủy liên kết với ${child?.fullName ?? "học sinh"}?`}
          confirmLabel="Hủy liên kết" tone="danger" busy={unlink.isPending}
          onCancel={() => setConfirmUnlink(false)}
          onConfirm={() => { if (selected !== null) unlink.mutate(selected); }}>
          Bạn sẽ không xem được tiến độ của con nữa. Lịch sử học tập của con vẫn được giữ nguyên.
        </ConfirmDialog>
        {historySkill && selected !== null && (
          <SkillHistoryPanel studentId={selected} skill={historySkill} from={from} to={to}
            onClose={() => setHistorySkill(null)} />
        )}
      </div>
    </ParentLayout>
  );
}
