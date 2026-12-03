import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ParentLayout, StudentLayout } from "../../../components/layout/Layouts";
import { parentApi } from "../api/parentApi";
import type { ParentChild } from "../../../types/parent";
import "./parent.css";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Không thể tải dữ liệu.";
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleString("vi-VN") : "Chưa có";

export function StudentParentLinkPage() {
  const [issued, setIssued] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState("");
  const mutation = useMutation({ mutationFn: parentApi.issueCode,
    onSuccess: (code) => { setIssued(code); setError(""); },
    onError: (reason) => setError(errorMessage(reason)) });
  return <StudentLayout><section className="parent-shell card">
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
  </section></StudentLayout>;
}

export function ParentDashboardPage() {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [notice, setNotice] = useState("");
  const children = useQuery({ queryKey: ["parent", "children"], queryFn: parentApi.children });
  useEffect(() => { if (selected === null && children.data?.length) setSelected(children.data[0].studentId); }, [selected, children.data]);
  const progress = useQuery({ queryKey: ["parent", "progress", selected, from, to],
    queryFn: () => parentApi.progress(selected ?? 0, from || undefined, to || undefined), enabled: selected !== null });
  const report = useQuery({ queryKey: ["parent", "report", selected, from, to],
    queryFn: () => parentApi.report(selected ?? 0, from || undefined, to || undefined), enabled: selected !== null });
  const link = useMutation({ mutationFn: parentApi.link, onSuccess: async (child) => {
    setNotice(`${child.fullName} đã được liên kết.`); setCode(""); setSelected(child.studentId);
    await cache.invalidateQueries({ queryKey: ["parent", "children"] });
  }, onError: (reason) => setNotice(errorMessage(reason)) });
  const unlink = useMutation({ mutationFn: parentApi.unlink, onSuccess: async (_result, studentId) => {
    const remaining = (cache.getQueryData<ParentChild[]>(["parent", "children"]) ?? [])
      .filter((child) => child.studentId !== studentId);
    cache.setQueryData(["parent", "children"], remaining);
    setSelected(remaining[0]?.studentId ?? null);
    setNotice("Đã hủy liên kết. Lịch sử học tập vẫn được giữ nguyên.");
    await cache.invalidateQueries({ queryKey: ["parent", "children"] });
  }, onError: (reason) => setNotice(errorMessage(reason)) });
  function submitLink(event: FormEvent) { event.preventDefault(); link.mutate(code.trim()); }

  return <ParentLayout><div className="parent-shell">
    <header className="parent-hero"><h1>Tiến độ học tập của con</h1><p>Chỉ hiển thị học sinh đã liên kết bằng mã do chính học sinh tạo.</p></header>
    {notice && <p role="status" className="parent-notice">{notice}</p>}
    <section className="card parent-panel">
      <h2>Liên kết tài khoản học sinh</h2>
      <p>Nhờ con đăng nhập và tạo mã liên kết trong không gian học sinh.</p>
      <form className="parent-link-form" onSubmit={submitLink}>
        <label htmlFor="parent-link-code">Mã liên kết</label>
        <input id="parent-link-code" value={code} onChange={(event) => setCode(event.target.value)}
          maxLength={43} required autoComplete="one-time-code" />
        <button className="button" disabled={link.isPending}>{link.isPending ? "Đang liên kết…" : "Liên kết"}</button>
      </form>
    </section>
    {children.isLoading && <p>Đang tải danh sách…</p>}
    {children.error && <p role="alert">{errorMessage(children.error)}</p>}
    <section className="parent-children" aria-label="Danh sách con đã liên kết">
      {children.data?.map((child) => <button key={child.studentId} type="button"
        className={`parent-child ${selected === child.studentId ? "is-selected" : ""}`}
        onClick={() => setSelected(child.studentId)}>
        <strong>{child.fullName}</strong><span>{child.gradeName}</span>
      </button>)}
    </section>
    {selected === null && children.data?.length === 0 && <p>Chưa có tài khoản học sinh được liên kết.</p>}
    {selected !== null && <>
      <section className="card parent-panel">
        <div className="parent-panel-heading"><h2>Báo cáo theo thời gian</h2>
          <button type="button" className="parent-unlink" disabled={unlink.isPending}
            onClick={() => { if (window.confirm("Hủy liên kết tài khoản này? Lịch sử học tập sẽ được giữ lại.")) unlink.mutate(selected); }}>Hủy liên kết</button>
        </div>
        <div className="parent-date-filter">
          <label>Từ ngày<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>Đến ngày<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        </div>
        {report.isLoading ? <p>Đang tổng hợp…</p> : report.error ? <p role="alert">{errorMessage(report.error)}</p> : report.data && <div className="parent-metrics">
          <p><strong>{report.data.practiceCorrect}/{report.data.practiceAttempts}</strong><span>Luyện tập đúng{report.data.practiceAccuracyPercent === null ? " · chưa có dữ liệu" : ` · ${report.data.practiceAccuracyPercent}%`}</span></p>
          <p><strong>{report.data.completedAssessments}</strong><span>Assessment hoàn thành · {report.data.assessmentAccuracyPercent === null ? "chưa có dữ liệu" : `${report.data.assessmentAccuracyPercent}% đúng`}</span></p>
          <p><strong>{report.data.hintUses}</strong><span>Lượt sử dụng gợi ý</span></p>
          <p><strong>{report.data.completedWork}/{report.data.assignedWork}</strong><span>Bài được giao hoàn thành</span></p>
        </div>}
      </section>
      {progress.isLoading ? <p>Đang tải hồ sơ…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p> : progress.data && <>
        <section className="card parent-panel"><h2>Kỹ năng</h2>
          <p>Các hoạt động trong báo cáo được lọc theo khoảng ngày; Mastery là mức hiện tại, không phải mức tại ngày cuối khoảng.</p>
          {!progress.data.skills.length ? <p>Chưa có dữ liệu kỹ năng trong khoảng thời gian này.</p> : <ul className="parent-list">{progress.data.skills.map((skill) => <li key={skill.skillCode}>
            <span><strong>{skill.skillName} · {skill.skillCode}</strong><small>Mastery: {skill.masteryLevel} · Practice: {skill.practiceAttempts} · Hint: {skill.hintUses} · Assessment: {skill.completedAssessments}</small></span>
          </li>)}</ul>}
        </section>
        <section className="card parent-panel"><h2>Bài đã giao</h2>
          {!progress.data.assignments.length ? <p>Không có bài được giao trong khoảng thời gian này.</p> : <ul className="parent-list">{progress.data.assignments.map((item) => <li key={item.assignmentId}>
            <span><strong>{item.title}</strong><small>{item.kind} · {item.status} · Hạn: {dateLabel(item.dueAt)}</small></span>
          </li>)}</ul>}
        </section>
        <section className="card parent-panel"><h2>Hoạt động học tập</h2>
          {!progress.data.activities.length ? <p>Chưa có hoạt động trong khoảng thời gian này.</p> : <ul className="parent-list">{progress.data.activities.slice(0, 30).map((activity) => <li key={`${activity.kind}-${activity.activityId}`}>
            <span><strong>{activity.title}</strong><small>{activity.kind} · {activity.skillCodes || "Chưa phân loại"} · {dateLabel(activity.occurredAt)} · Hint: {activity.hintCount}{activity.kind === "PRACTICE" ? ` · ${activity.correct ? "Đúng" : "Chưa đúng"}` : ` · ${activity.correctCount}/${activity.totalCount}`}</small></span>
          </li>)}</ul>}
        </section>
      </>}
    </>}
  </div></ParentLayout>;
}
