import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/auth";
import { TeacherLayout } from "../../../components/layout/Layouts";
import { teacherApi } from "../api/teacherApi";
import { useTeacherData } from "../hooks/useTeacher";
import type { TeacherContent } from "../../../types/teacher";
import "./teacherCore.css";

const message = (error: unknown) => error instanceof Error ? error.message : "Thao tác chưa thành công.";

function AssignmentStatus({ id }: { id: number }) {
  const status = useQuery({ queryKey: ["teacher", "assignment", id, "status"],
    queryFn: () => teacherApi.assignmentStatus(id) });
  if (status.isLoading) return <small>Đang tải tiến độ…</small>;
  if (status.error) return <small role="alert">{message(status.error)}</small>;
  return <small>{status.data?.map((student) => `${student.fullName}: ${student.status} (${student.correctCount}/${student.attemptCount} đúng)`).join(" · ")}</small>;
}

export function TeacherCorePage() {
  const { profile } = useAuth();
  const pendingApproval =
    Boolean(profile?.teacherApprovalStatus) && profile?.teacherApprovalStatus !== "APPROVED";
  const cache = useQueryClient();
  const [classId, setClassId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [gradeId, setGradeId] = useState(0);
  const [year, setYear] = useState("");
  const [username, setUsername] = useState("");
  const [editName, setEditName] = useState("");
  const [editYear, setEditYear] = useState("");
  const [kind, setKind] = useState<"PRACTICE" | "ASSESSMENT">("PRACTICE");
  const [newAssessment, setNewAssessment] = useState(false);
  const [title, setTitle] = useState("");
  const [contentIds, setContentIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [availableFrom, setAvailableFrom] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const data = useTeacherData(classId, !pendingApproval);
  const selectedClass = data.classes.data?.find((item) => item.id === classId);
  const selectable = data.content.data?.filter((item) => item.kind === (kind === "PRACTICE" || newAssessment ? "EXERCISE" : "ASSESSMENT")) ?? [];

  useEffect(() => {
    if (classId === null && data.classes.data?.length) setClassId(data.classes.data[0].id);
  }, [classId, data.classes.data]);

  useEffect(() => {
    setEditName(selectedClass?.name ?? "");
    setEditYear(selectedClass?.schoolYear ?? "");
  }, [selectedClass?.id, selectedClass?.name, selectedClass?.schoolYear]);

  async function action(work: () => Promise<unknown>) {
    setNotice("");
    setBusy(true);
    try {
      await work();
      await cache.invalidateQueries({ queryKey: ["teacher"] });
      setNotice("Đã lưu thành công.");
    } catch (error) { setNotice(message(error)); }
    finally { setBusy(false); }
  }

  function toggle(ids: number[], value: number, update: (next: number[]) => void) {
    update(ids.includes(value) ? ids.filter((id) => id !== value) : [...ids, value]);
  }

  async function createClass(event: FormEvent) {
    event.preventDefault();
    await action(async () => {
      const created = await teacherApi.createClass({ name, gradeId, schoolYear: year || undefined });
      setClassId(created.id);
      setName("");
    });
  }

  async function enroll(event: FormEvent) {
    event.preventDefault();
    if (classId === null) return;
    await action(async () => { await teacherApi.enroll(classId, username); setUsername(""); });
  }

  async function assign(event: FormEvent) {
    event.preventDefault();
    if (classId === null) return;
    await action(async () => {
      const start = availableFrom ? new Date(availableFrom).toISOString() : undefined;
      const due = dueAt ? new Date(dueAt).toISOString() : undefined;
      if (kind === "ASSESSMENT" && newAssessment) {
        if (!due) throw new Error("Cần chọn hạn hoàn thành.");
        await teacherApi.createAssessment({ classroomId: classId, title,
          exerciseIds: contentIds, studentIds, availableFrom: start, dueAt: due });
      } else {
        await teacherApi.createAssignment({ classroomId: classId, title, kind, contentIds,
          studentIds, availableFrom: start, dueAt: due });
      }
      setTitle(""); setContentIds([]); setStudentIds([]);
    });
  }

  return <TeacherLayout><div className="teacher-core">
    <section className="hero"><h1>Lớp học của tôi</h1><p>Quản lý lớp, xem học liệu và giao bài từ nội dung đã được duyệt.</p></section>
    {pendingApproval ? (
      <section className="card teacher-panel" role="alert">
        <h2>Tài khoản giáo viên đang chờ phê duyệt</h2>
        <p>Quản trị viên cần duyệt tài khoản giáo viên trước khi bạn có thể quản lý lớp học hoặc giao bài.</p>
      </section>
    ) : <>
    {notice && <p role="status" className="teacher-notice">{notice}</p>}
    {data.classes.isLoading && <p>Đang tải lớp học…</p>}
    {data.classes.error && <p role="alert">{message(data.classes.error)}</p>}
    <div className="teacher-grid">
      <section className="card teacher-panel"><h2>Tạo lớp</h2>
        <form onSubmit={createClass} className="teacher-form">
          <label>Tên lớp<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>Khối lớp<select required value={gradeId} onChange={(event) => setGradeId(Number(event.target.value))}>
            <option value={0}>Chọn khối lớp</option>{data.grades.data?.map((grade) => <option key={grade.id} value={grade.id}>{grade.name}</option>)}
          </select></label>
          <label>Năm học (không bắt buộc)<input placeholder="2026-2027" pattern="[0-9]{4}-[0-9]{4}" value={year} onChange={(event) => setYear(event.target.value)} /></label>
          <button className="button" disabled={busy} type="submit">Tạo lớp</button>
        </form>
      </section>
      <section className="card teacher-panel"><h2>Chọn lớp</h2>
        {!data.classes.data?.length && !data.classes.isLoading && <p>Chưa có lớp học.</p>}
        <div className="teacher-class-list">{data.classes.data?.map((item) => <button className={item.id === classId ? "is-selected" : ""} type="button" key={item.id} onClick={() => { setClassId(item.id); setContentIds([]); setStudentIds([]); }}>
          <strong>{item.name}</strong><span>{item.studentCount} học sinh · {item.schoolYear ?? "Chưa đặt năm học"}</span>
        </button>)}</div>
      </section>
    </div>
    {selectedClass && <>
      <section className="card teacher-panel"><h2>Thông tin lớp · {selectedClass.classCode}</h2>
        <form className="teacher-inline" onSubmit={(event) => { event.preventDefault(); void action(() => teacherApi.updateClass(selectedClass.id, { name: editName, schoolYear: editYear || undefined })); }}>
          <label>Tên lớp<input required maxLength={120} value={editName} onChange={(event) => setEditName(event.target.value)} /></label>
          <label>Năm học<input placeholder="2026-2027" pattern="[0-9]{4}-[0-9]{4}" value={editYear} onChange={(event) => setEditYear(event.target.value)} /></label>
          <button className="button" disabled={busy} type="submit">Lưu lớp</button>
        </form>
      </section>
      <section className="card teacher-panel"><h2>{selectedClass.name} · Danh sách học sinh</h2>
        <form className="teacher-inline" onSubmit={enroll}>
          <label>Thêm bằng tên đăng nhập<input required value={username} onChange={(event) => setUsername(event.target.value)} /></label>
          <button className="button" type="submit" disabled={busy}>Thêm học sinh</button>
        </form>
        {data.students.isLoading ? <p>Đang tải học sinh…</p> : !data.students.data?.length ? <p>Lớp chưa có học sinh.</p> :
          <ul className="teacher-list">{data.students.data.map((student) => <li key={student.id}><span>{student.fullName} <small>({student.username})</small></span>
            <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Xóa ${student.fullName} khỏi lớp?`)) void action(() => teacherApi.removeStudent(selectedClass.id, student.id)); }}>Rời lớp</button></li>)}</ul>}
      </section>
      <section className="card teacher-panel"><h2>Chương trình và học liệu</h2>
        <h3>Bài học theo chương trình</h3>
        {data.curriculum.isLoading ? <p>Đang tải chương trình…</p> : !data.curriculum.data?.length ? <p>Chưa có bài học xuất bản cho khối này.</p> :
          <ul className="teacher-list">{data.curriculum.data.map((lesson) => <li key={lesson.id}><span><strong>{lesson.title}</strong><small>{lesson.subjectName} · {lesson.topicName} · {lesson.code}</small></span></li>)}</ul>}
        <h3>Học liệu và nội dung có thể chọn</h3>
        {data.content.isLoading ? <p>Đang tải học liệu…</p> : !data.content.data?.length ? <p>Chưa có nội dung được duyệt cho khối này.</p> :
          <ul className="teacher-list">{data.content.data.map((item: TeacherContent) => <li key={`${item.kind}-${item.id}`}><span><strong>{item.title}</strong> <small>{item.kind} · {item.code}</small></span></li>)}</ul>}
      </section>
      <section className="card teacher-panel"><h2>Giao bài</h2>
        <form onSubmit={assign} className="teacher-form">
          <label>Loại bài<select value={kind} onChange={(event) => { setKind(event.target.value as "PRACTICE" | "ASSESSMENT"); setContentIds([]); }}><option value="PRACTICE">Luyện tập</option><option value="ASSESSMENT">Đánh giá</option></select></label>
          {kind === "ASSESSMENT" && <label className="teacher-check"><input type="checkbox" checked={newAssessment} onChange={(event) => { setNewAssessment(event.target.checked); setContentIds([]); }} />Tạo bài đánh giá mới từ 5 câu hỏi đã duyệt</label>}
          <label>Tiêu đề<input required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
          <fieldset><legend>Chọn nội dung {kind === "ASSESSMENT" ? newAssessment ? "(đúng 5 câu cùng 1 kỹ năng)" : "(một bài đánh giá)" : ""}</legend>
            {!selectable.length && <p>Chưa có nội dung khả dụng.</p>}
            {selectable.map((item) => <label className="teacher-check" key={item.id}><input type={kind === "ASSESSMENT" && !newAssessment ? "radio" : "checkbox"} name="content" checked={contentIds.includes(item.id)} onChange={() => kind === "ASSESSMENT" && !newAssessment ? setContentIds([item.id]) : toggle(contentIds, item.id, setContentIds)} />{item.title}</label>)}
          </fieldset>
          <fieldset><legend>Người nhận</legend>{!data.students.data?.length && <p>Thêm học sinh vào lớp trước.</p>}
            {data.students.data?.map((student) => <label className="teacher-check" key={student.id}><input type="checkbox" checked={studentIds.includes(student.id)} onChange={() => toggle(studentIds, student.id, setStudentIds)} />{student.fullName}</label>)}
          </fieldset>
          <label>Bắt đầu (không bắt buộc)<input type="datetime-local" value={availableFrom} onChange={(event) => setAvailableFrom(event.target.value)} /></label>
          <label>Hạn hoàn thành {kind === "ASSESSMENT" ? "(bắt buộc)" : "(không bắt buộc)"}<input type="datetime-local" required={kind === "ASSESSMENT"} value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label>
          <button className="button" disabled={busy || !studentIds.length || (kind === "ASSESSMENT" && newAssessment ? contentIds.length !== 5 : !contentIds.length)} type="submit">Giao bài</button>
        </form>
      </section>
      <section className="card teacher-panel"><h2>Bài đã giao</h2>
        {data.assignments.isLoading ? <p>Đang tải bài giao…</p> : !data.assignments.data?.length ? <p>Chưa giao bài nào.</p> :
          <ul className="teacher-list">{data.assignments.data.map((item) => <li key={item.id}><span><strong>{item.title}</strong> <small>{item.kind === "PRACTICE" ? "Luyện tập" : "Đánh giá"} · {item.studentIds.length} học sinh · {item.status}</small><AssignmentStatus id={item.id} /></span></li>)}</ul>}
      </section>
    </>}
    </>}
  </div></TeacherLayout>;
}
