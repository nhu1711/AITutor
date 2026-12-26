import { Fragment, useEffect, useMemo, useState, type FormEvent } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../../app/auth";
import { CatemyMiniCatSvg, type MiniCatVariant } from "../../../components/ui/CatemyMascot";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { TeacherLayout } from "../../../components/layout/Layouts";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { CampusHeading } from "../campus/CampusHeading";
import { TeacherCat, TeacherPageHeader } from "../campus/TeacherPageHeader";
import { Sticker } from "../campus/Sticker";
import { AvatarStack, Paginator, StackedBar, stripSkillCode } from "../campus/TeacherVisuals";
import { LibraryExplorer } from "./LibraryExplorer";
import { TeacherLibraryCampus } from "./TeacherLibraryCampus";
import { InteractiveLessonPlayer } from "../../learning/components/InteractiveLessonPlayer";
import { getInteractiveLessonByKey } from "../../learning/data/interactiveLessons";
import { TeacherExerciseSessionPreview } from "./TeacherExerciseSessionPreview";
import { TeacherLessonAssignment } from "./TeacherLessonAssignment";
import { teacherApi } from "../api/teacherApi";
import { groupByLesson } from "../campus/currentErrors";
import { confirmSimilarAssignment, SimilarAssignmentConfirmationRequired, similarAssignmentDetail } from "./confirmSimilarAssignment";
import { useTeacherData } from "../hooks/useTeacher";
import type { TeacherContent } from "../../../types/teacher";
import { ConfirmDialog } from "../../teacher-parent/components";
import teacherCat from "../campus/assets/03-meo-vang.svg";
import { TeacherAssignmentTopics } from "./TeacherAssignmentTopics";
import { groupAssignmentsByTopic } from "./assignmentTopics";
import "./teacherCore.css";
import "./teacherClasses.css";
import "./teacherStudents.css";
import "./teacherLibrary.css";
import "./teacherAssignments.css";
import "../../assignments/pages/studentAssignmentsV4.css";


type WorkspaceTab = "students" | "curriculum" | "assign" | "assigned";
/** Which part of this page a campus route shows. Without it the page keeps its original tabbed layout. */
export type CoreSection = "classes" | "students" | "library" | "assignments";
const SECTION_TAB: Record<CoreSection, WorkspaceTab> = {
  classes: "students", students: "students", library: "curriculum", assignments: "assigned",
};
type AssignMode = "PRACTICE" | "EXISTING_ASSESSMENT" | "NEW_ASSESSMENT";

const EXERCISE_TYPE_LABELS: Record<string, string> = {
  MULTIPLE_CHOICE: "Trắc nghiệm",
  TAP_TO_COUNT: "Chạm đếm",
  DRAG_DROP: "Kéo thả",
  FILL_BLANK: "Điền số",
  ORDERING: "Sắp xếp",
  MATCHING: "Nối cặp",
  SORTING: "Phân loại",
  PLACE_VALUE: "Chục & đơn vị",
  OPS_ACTIVITY: "Phép tính",
  SPEAK_NUMBER: "Đọc số",
  WRITE_NUMBER: "Viết số",
};

const STATUS_LABELS: Record<string, string> = {
  ASSIGNED: "Chưa làm",
  IN_PROGRESS: "Đang làm",
  COMPLETED: "Đã xong",
};

const ELEVEN_QUESTION_SKILLS = new Set(["NUM-02", "NUM-03"]);

function formatActiveSet(item: TeacherContent) {
  if (item.activeSetCode && item.activeSetVersion) {
    return `Bộ đề đang áp dụng: Bộ ${item.activeSetCode} · v${item.activeSetVersion}`;
  }
  return item.kind === "ASSESSMENT" ? "Đề tự tạo" : null;
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : "Thao tác chưa thành công.";

/** Three kinds of work the teacher gives: free practice, a test, and "ôn tập" (practice made from the suggestions of the Support page). */
type AssignmentGroup = "PRACTICE" | "REVIEW" | "ASSESSMENT";
const ASSIGNMENT_GROUP_LABEL: Record<AssignmentGroup, string> = { PRACTICE: "Luyện tập", REVIEW: "Ôn tập", ASSESSMENT: "Kiểm tra" };
const assignmentGroup = (item: { kind: "PRACTICE" | "ASSESSMENT"; review: boolean }): AssignmentGroup =>
  item.kind === "ASSESSMENT" ? "ASSESSMENT" : item.review ? "REVIEW" : "PRACTICE";

function localDateTimeInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function formatExerciseType(type?: string | null) {
  if (!type) return null;
  return EXERCISE_TYPE_LABELS[type] ?? type;
}

function AssignmentStatus({ id, dueAt }: { id: number; dueAt: string | null }) {
  const location = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<"status" | "score">("status");
  const [shown, setShown] = useState(10);
  const status = useQuery({
    queryKey: ["teacher", "assignment", id, "status"],
    queryFn: () => teacherApi.assignmentStatus(id),
  });
  if (status.isLoading) return <small className="teacher-muted">Đang tải tiến độ…</small>;
  if (status.error) return <small role="alert">{message(status.error)}</small>;
  if (!status.data?.length) return <small className="teacher-muted">Chưa có học sinh nhận bài.</small>;
  const rows = status.data;
  const done = rows.filter((row) => row.status === "COMPLETED").length;
  const working = rows.filter((row) => row.status === "IN_PROGRESS").length;
  const assigned = rows.length - done - working;
  const attempted = rows.filter((row) => row.attemptCount > 0);
  const attempts = attempted.reduce((sum, row) => sum + row.attemptCount, 0);
  const correct = attempted.reduce((sum, row) => sum + row.correctCount, 0);
  const average = attempts ? Math.round(correct / attempts * 100) : null;
  const nearDue = dueAt !== null && new Date(dueAt).getTime() - Date.now() <= 2 * 86_400_000;
  const attention = rows.filter((row) => (row.attemptCount && row.correctCount / row.attemptCount < .5) || (nearDue && row.status === "ASSIGNED"));
  const visible = rows.filter((row) => row.fullName.toLocaleLowerCase("vi-VN").includes(search.toLocaleLowerCase("vi-VN")))
    .sort((a, b) => order === "score" ? (a.attemptCount ? a.correctCount / a.attemptCount : -1) - (b.attemptCount ? b.correctCount / b.attemptCount : -1)
      : ["ASSIGNED", "IN_PROGRESS", "COMPLETED"].indexOf(a.status) - ["ASSIGNED", "IN_PROGRESS", "COMPLETED"].indexOf(b.status));
  return (
    <div className="tc-assignment-status">
      <strong>{done}/{rows.length} đã xong</strong>
      <StackedBar label="Tiến độ bài đã giao" rows={[{ label: "Đã xong", value: done, color: "#46b889" }, { label: "Đang làm", value: working, color: "#f3b83f" }, { label: "Chưa làm", value: assigned, color: "#c4c3d0" }]} />
      <div className="tc-assignment-meta"><span>{average === null ? "Chưa có lượt làm" : `Đúng trung bình ${average}%`}</span>{attention.length > 0 && <span>Cần chú ý <AvatarStack names={attention.map((row) => row.fullName)} /></span>}</div>
      <button className="tc-assignment-expand" type="button" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>Xem {rows.length} học sinh {expanded ? "▴" : "▾"}</button>
      {expanded && <div className="tc-assignment-table-wrap"><div className="tc-assignment-controls"><input type="search" aria-label="Tìm học sinh trong bài đã giao" placeholder="Tìm học sinh…" value={search} onChange={(event) => { setSearch(event.target.value); setShown(10); }}/><select aria-label="Sắp xếp học sinh" value={order} onChange={(event) => setOrder(event.target.value as "status" | "score")}><option value="status">Theo trạng thái</option><option value="score">Theo tỉ lệ đúng</option></select></div>
        <table className="tc-assignment-table"><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Đúng</th><th>Lượt làm</th></tr></thead><tbody>{visible.slice(0, shown).map((student) => <tr key={student.studentId}><th scope="row"><Link to={`/teacher/students/${student.studentId}/learning`} state={{ from: `${location.pathname}${location.search}` }}>{student.fullName}</Link></th><td>{STATUS_LABELS[student.status]}</td><td>{student.attemptCount ? `${Math.round(student.correctCount / student.attemptCount * 100)}%` : "—"}</td><td>{student.attemptCount}</td></tr>)}</tbody></table>
        {visible.length > 10 && shown >= visible.length ? <button type="button" className="tc-table-collapse" onClick={() => setShown(10)}>Thu gọn danh sách</button> : <Paginator shown={shown} total={visible.length} onMore={() => setShown((count) => count + 10)} />}</div>}
    </div>
  );
}

function safePreviewUrl(url: string | null): string | null {
  if (!url) return null;
  const value = url.trim();
  if (/^https?:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value)) return value;
  return null;
}

function searchText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi-VN").replace(/^@/, "");
}

function displayStudentName(name: string): string {
  return name.replace(/\s*·\s*demo\s*\d+$/i, "");
}

function MaterialPreviewDetails({ classId, materialId, initiallyOpen = false }: { classId: number; materialId: number; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const preview = useQuery({
    queryKey: ["teacher", classId, "material-preview", materialId],
    queryFn: () => teacherApi.materialPreview(classId, materialId),
    enabled: open,
  });
  return <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Xem trước học liệu</summary>
    {open && (preview.isLoading ? <p>Đang tải bản xem trước…</p>
      : preview.error ? <p role="alert">{message(preview.error)} <button type="button" onClick={() => void preview.refetch()}>Thử lại</button></p>
      : preview.data ? <div className="teacher-material-preview">
        <p>{preview.data.description || preview.data.title}</p>
        {!preview.data.components.length && <p>Học liệu chưa có thành phần để xem trước.</p>}
        {preview.data.components.map((component) => {
          const url = safePreviewUrl(component.storageUrl);
          const interactive = component.componentType === "INTERACTIVE" ? getInteractiveLessonByKey(url) : undefined;
          return <div key={component.orderIndex} className="teacher-material-component">
            <strong>{({ TEXT: "Nội dung đọc", IMAGE: "Hình minh họa", VIDEO: "Video", AUDIO: "Âm thanh", TTS: "Lời đọc", INTERACTIVE: "Nội dung tương tác", EMBED: "Nội dung nhúng" } as Record<string, string>)[component.componentType] ?? "Nội dung bài học"}</strong>
            {component.text && <p>{component.text}</p>}
            {component.componentType === "IMAGE" && (url
              ? <img src={url} alt={component.altText || "Hình ảnh học liệu"} />
              : <p role="alert">Không thể tải hình ảnh học liệu.</p>)}
            {component.componentType === "VIDEO" && (url
              ? <video src={url} controls aria-label="Video học liệu" />
              : <p role="alert">Không thể phát video học liệu.</p>)}
            {(component.componentType === "AUDIO" || component.componentType === "TTS") && (url
              ? <audio src={url} controls aria-label="Âm thanh học liệu" />
              : <p role="alert">Không thể phát âm thanh học liệu.</p>)}
            {interactive ? <InteractiveLessonPlayer lesson={interactive} practiceTo="/teacher/library"/> : (component.componentType === "INTERACTIVE" || component.componentType === "EMBED") && (url && !url.startsWith("/interactive/")
              ? <a href={url} target="_blank" rel="noopener noreferrer">Mở nội dung tương tác</a>
              : <p>Nội dung tương tác này chưa có trang xem trước cho giáo viên.</p>)}
            {component.transcript && <p>Bản chép lời: {component.transcript}</p>}
          </div>;
        })}
      </div> : null)}
  </details>;
}

function PracticePreviewDetails({ classId, items }: { classId: number; items: TeacherContent[] }) {
  const queries = useQueries({ queries: items.map((item) => ({ queryKey: ["teacher", classId, "content-preview", "EXERCISE", item.id], queryFn: () => teacherApi.contentPreview(classId, item.id, "EXERCISE") })) });
  const failed = queries.find((query) => query.error);
  const previews = queries.map((query) => query.data);
  return <div className="tc-catalog-preview tc-catalog-preview--session">
    {queries.some((query) => query.isLoading) ? <p role="status">Đang tải câu hỏi luyện tập…</p> : failed ? <p role="alert">{message(failed.error)} <button type="button" onClick={() => void failed.refetch()}>Thử lại</button></p> : previews.every(Boolean) ? <TeacherExerciseSessionPreview mode="PRACTICE" preview={{ id: items[0].id, kind: "EXERCISE", title: items[0].lessonTitle ?? "Luyện tập", questions: previews.flatMap((preview) => preview?.questions ?? []) }}/> : null}
  </div>;
}

function ContentPreviewDetails({ classId, item, initiallyOpen = false }: { classId: number; item: TeacherContent; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const preview = useQuery({
    queryKey: ["teacher", classId, "content-preview", item.kind, item.id],
    queryFn: () => teacherApi.contentPreview(classId, item.id, item.kind as "EXERCISE" | "ASSESSMENT"),
    enabled: open,
  });
  if (initiallyOpen) return <div className="tc-catalog-preview tc-catalog-preview--session">
    {preview.isLoading ? <p role="status">Đang tải câu hỏi…</p>
      : preview.error ? <p role="alert">{message(preview.error)} <button type="button" onClick={() => void preview.refetch()}>Thử lại</button></p>
        : preview.data ? <TeacherExerciseSessionPreview preview={preview.data} mode={item.kind === "ASSESSMENT" ? "ASSESSMENT" : "PRACTICE"}/>
          : null}
  </div>;
  return <div className="tc-catalog-preview tc-catalog-preview--session">
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Xem trước giao diện {item.kind === "ASSESSMENT" ? "bài kiểm tra" : "câu hỏi"}</summary>
      {open && (preview.isLoading ? <p role="status">Đang tải câu hỏi…</p>
        : preview.error ? <p role="alert">{message(preview.error)} <button type="button" onClick={() => void preview.refetch()}>Thử lại</button></p>
          : preview.data ? <TeacherExerciseSessionPreview preview={preview.data} mode={item.kind === "ASSESSMENT" ? "ASSESSMENT" : "PRACTICE"}/>
            : null)}
    </details>
  </div>;
}

const CORE_HEADINGS: Record<CoreSection, { title: string; sticker: string; text: string }> = {
  classes: { title: "Lớp của tôi", sticker: "school", text: "Tạo lớp, chọn lớp đang làm việc và cập nhật thông tin lớp." },
  students: { title: "Danh sách lớp", sticker: "kids", text: "Thêm học sinh bằng tên đăng nhập hoặc cho học sinh rời lớp." },
  library: { title: "Chương trình và học liệu", sticker: "box", text: "Tra cứu chủ đề, bài học, kỹ năng và học liệu của lớp đang chọn." },
  assignments: { title: "Quản lý bài tập", sticker: "tasks", text: "Chọn bài trong kho học liệu để giao cho cả lớp và theo dõi tiến độ." },
};

function CorePageHeading({ section, pendingApproval, showCreateClass, onToggleCreate, composing, onToggleCompose, studentCount }: {
  section: CoreSection; pendingApproval: boolean; showCreateClass: boolean; onToggleCreate: () => void;
  composing: boolean; onToggleCompose: () => void; studentCount?: number;
}) {
  const heading = CORE_HEADINGS[section];
  if (section === "classes") {
    return <TeacherPageHeader tag="LỚP HỌC" title="Lớp của tôi" seed={1}
      action={!pendingApproval && <button type="button" className="tv4-btn" onClick={onToggleCreate}>
        <Plus aria-hidden="true" size={19} />{showCreateClass ? "Đóng tạo lớp" : "Tạo lớp"}
      </button>} />;
  }
  if (section === "students") {
    return <TeacherPageHeader tag="DANH SÁCH LỚP" title="Học sinh của tôi" seed={2}
      count={studentCount === undefined ? undefined : `${studentCount} học sinh`} />;
  }
  if (section === "library") return null;
  if (section === "assignments") {
    return <TeacherPageHeader tag="GIAO VÀ THEO DÕI BÀI" title={composing ? "Giao bài mới" : heading.title} seed={3}
      action={!pendingApproval && <button type="button" className="tv4-btn" onClick={onToggleCompose}>
        {composing ? <ClipboardList aria-hidden="true" size={19} /> : <Plus aria-hidden="true" size={19} />}
        {composing ? "Xem bài đã giao" : "Giao bài"}
      </button>} />;
  }
  return <CampusHeading title={heading.title} sticker={heading.sticker} text={heading.text} />;
}

export function TeacherCorePage({ section }: { section?: CoreSection } = {}) {
  const campus = useTeacherCampus();
  const location = useLocation();
  const navigate = useNavigate();
  const inCampus = Boolean(campus && section);
  const { profile } = useAuth();
  const pendingApproval =
    Boolean(profile?.teacherApprovalStatus) && profile?.teacherApprovalStatus !== "APPROVED";
  const cache = useQueryClient();

  const [localClassId, setLocalClassId] = useState<number | null>(null);
  const classId = inCampus && campus ? campus.classId : localClassId;
  const setClassId = inCampus && campus ? campus.setClassId : setLocalClassId;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(section ? SECTION_TAB[section] : "students");
  const [showCreateClass, setShowCreateClass] = useState(false);

  // UC-10 state
  const [name, setName] = useState("");
  const [gradeId, setGradeId] = useState(0);
  const [year, setYear] = useState("");
  const [username, setUsername] = useState("");
  const [showEnrollment, setShowEnrollment] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentFilter, setStudentFilter] = useState<"ALL" | "ATTENTION" | "NOT_STARTED">("ALL");
  const [studentToRemove, setStudentToRemove] = useState<{ id: number; name: string } | null>(null);
  const [assignmentToClose, setAssignmentToClose] = useState<number | null>(null);
  const [similarAssignment, setSimilarAssignment] = useState<SimilarAssignmentConfirmationRequired | null>(null);
  const [editName, setEditName] = useState("");
  const [editYear, setEditYear] = useState("");

  // UC-12 & UC-13 composer state
  const [assignMode, setAssignMode] = useState<AssignMode>("PRACTICE");
  const [editingAssignmentId, setEditingAssignmentId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contentIds, setContentIds] = useState<number[]>([]);
  const [assignmentLessonCode, setAssignmentLessonCode] = useState<string>();
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [availableFrom, setAvailableFrom] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [practiceTopicFilter, setPracticeTopicFilter] = useState("ALL");
  const [practiceSkillFilter, setPracticeSkillFilter] = useState("ALL");
  const [practiceSearch, setPracticeSearch] = useState("");
  const [assessmentSkillCode, setAssessmentSkillCode] = useState("");

  // Assigned list filter
  const [assignedKindFilter, setAssignedKindFilter] = useState<"ALL" | "PRACTICE" | "REVIEW" | "ASSESSMENT">("ALL");
  const [assignedDueFilter, setAssignedDueFilter] = useState<"ALL" | "DUE_SOON" | "OVERDUE" | "NO_DUE">("ALL");
  const [campusAssignmentFilter, setCampusAssignmentFilter] = useState<"ALL" | "PRACTICE" | "REVIEW" | "ASSESSMENT" | "UNAVAILABLE">("ALL");
  const [selectedAssignment, setSelectedAssignment] = useState<number | null>(null);
  const [assignedShown, setAssignedShown] = useState(8);
  const [endedOpen, setEndedOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const data = useTeacherData(classId, !pendingApproval);
  const Frame = inCampus ? Fragment : TeacherLayout;
  const selectedClass = data.classes.data?.find((item) => item.id === classId);

  useEffect(() => {
    if (section) setActiveTab(SECTION_TAB[section]);
  }, [section]);
  const availableGrades = data.grades.data ?? [];
  const createGradeId = availableGrades.length === 1 ? availableGrades[0].id : gradeId;
  const allContent = useMemo(() => data.content.data ?? [], [data.content.data]);
  const allCurriculum = useMemo(() => data.curriculum.data ?? [], [data.curriculum.data]);
  const allStudents = useMemo(() => data.students.data ?? [], [data.students.data]);
  const allAssignments = useMemo(() => data.assignments.data ?? [], [data.assignments.data]);
  const classProgress = useQuery({
    queryKey: ["teacher", "class-progress", classId, {}],
    queryFn: () => teacherApi.classProgress(classId ?? 0),
    enabled: inCampus && section === "students" && !pendingApproval && classId !== null,
  });
  const overdueAssignments = allAssignments.filter((item) => item.dueAt !== null && new Date(item.dueAt).getTime() < Date.now());
  const overdueStatusQueries = useQueries({
    queries: overdueAssignments.map((item) => ({
      queryKey: ["teacher", "assignment", item.id, "status"],
      queryFn: () => teacherApi.assignmentStatus(item.id),
      // Only load overdue assignment details when the teacher opens the attention filter.
      enabled: inCampus && section === "students" && !pendingApproval && studentFilter === "ATTENTION",
    })),
  });
  const overdueStudentIds = useMemo(() => {
    const ids = new Set<number>();
    for (const query of overdueStatusQueries) {
      for (const row of query.data ?? []) if (row.status === "ASSIGNED") ids.add(row.studentId);
    }
    return ids;
  }, [overdueStatusQueries]);
  const progressByStudent = useMemo(() => new Map((classProgress.data?.students ?? []).map((item) => [item.studentId, item])), [classProgress.data]);
  const visibleStudents = useMemo(() => {
    const keyword = searchText(studentSearch.trim());
    return allStudents.filter((student) => {
      const progress = progressByStudent.get(student.id);
      const attention = overdueStudentIds.has(student.id) || (progress?.assessmentAccuracyPercent !== null && progress?.assessmentAccuracyPercent !== undefined && progress.assessmentAccuracyPercent < 50);
      const notStarted = Boolean(progress && progress.practiceAttempts === 0 && progress.assessedSkills === 0 && progress.completedWork === 0);
      const matchesFilter = studentFilter === "ALL" || (studentFilter === "ATTENTION" ? attention : notStarted);
      const matchesSearch = !keyword || searchText(`${student.fullName} ${displayStudentName(student.fullName)} ${student.username}`).includes(keyword);
      return matchesFilter && matchesSearch;
    });
  }, [allStudents, overdueStudentIds, progressByStudent, studentFilter, studentSearch]);
  // UC-12 recipients by group: one group per lesson whose questions students currently have wrong (read-only).
  const currentErrors = useQuery({
    queryKey: ["teacher", "current-errors", classId],
    queryFn: () => teacherApi.currentErrors(classId ?? 0),
    enabled: !pendingApproval && classId !== null,
  });
  const errorGroups = useMemo(() => groupByLesson(currentErrors.data ?? []), [currentErrors.data]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const assignmentId = Number(params.get("assignment"));
    const studentId = Number(params.get("student"));
    if (section === "students" && studentId && allStudents.length) {
      const student = allStudents.find((item) => item.id === studentId);
      if (student) {
        const requestedFrom = (location.state as { from?: unknown } | null)?.from;
        const from = typeof requestedFrom === "string" && requestedFrom.startsWith("/teacher")
          ? requestedFrom
          : "/teacher/students";
        navigate(`/teacher/students/${student.id}/learning`, { replace: true, state: { from } });
      }
    }
    if (section === "assignments" && assignmentId && allAssignments.length) {
      const item = allAssignments.find((entry) => entry.id === assignmentId);
      if (!item) return;
      setAssignedKindFilter("ALL");
      setAssignedDueFilter("ALL");
      setCampusAssignmentFilter("ALL");
      setSelectedAssignment(assignmentId);
      setAssignedShown(allAssignments.length);
      if (item.status === "CLOSED") setEndedOpen(true);
      const timer = window.setTimeout(() => document.getElementById(`assignment-${assignmentId}`)?.scrollIntoView({ block: "center" }), 150);
      return () => window.clearTimeout(timer);
    }
  }, [location.search, location.state, navigate, section, allStudents, allAssignments]);

  useEffect(() => {
    if (classId === null && data.classes.data?.length) {
      setClassId(data.classes.data[0].id);
    }
  }, [classId, data.classes.data, setClassId]);

  useEffect(() => {
    setEditName(selectedClass?.name ?? "");
    setEditYear(selectedClass?.schoolYear ?? "");
    setStudentSearch("");
    setStudentFilter("ALL");
    setShowEnrollment(false);
    setStudentToRemove(null);
    setContentIds([]);
    setAssignmentLessonCode(undefined);
    setStudentIds([]);
    setAssessmentSkillCode("");
  }, [selectedClass?.id, selectedClass?.name, selectedClass?.schoolYear]);

  useEffect(() => {
    if (section !== "assignments" || !data.content.data || !selectedClass) return;
    const state = location.state as { contentIds?: unknown; classId?: unknown; kind?: unknown; lessonCode?: unknown } | null;
    if (!state || !Array.isArray(state.contentIds) || state.classId !== classId) return;
    const kind = state.kind === "ASSESSMENT" ? "ASSESSMENT" : "PRACTICE";
    const valid = new Set(allContent.filter((item) => item.kind === (kind === "ASSESSMENT" ? "ASSESSMENT" : "EXERCISE")).map((item) => item.id));
    const nextIds = state.contentIds.filter((id): id is number => typeof id === "number" && valid.has(id));
    if (!nextIds.length) return;
    setContentIds(nextIds);
    const firstSelected = allContent.find((item) => item.id === nextIds[0] && item.kind === (kind === "ASSESSMENT" ? "ASSESSMENT" : "EXERCISE"));
    setAssignmentLessonCode(typeof state.lessonCode === "string" ? state.lessonCode : firstSelected?.lessonCode ?? undefined);
    setAssignMode(kind === "ASSESSMENT" ? "EXISTING_ASSESSMENT" : "PRACTICE");
    setActiveTab("assign");
    // Consume the hand-over once; otherwise every refetch after assigning would re-select the same content.
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [section, location.state, location.pathname, location.search, classId, allContent, data.content.data, selectedClass, navigate]);

  // Derived exercises & assessments for UC-12 & UC-13
  const exercises = useMemo(
    () => allContent.filter((item) => item.kind === "EXERCISE"),
    [allContent],
  );
  const publishedAssessments = useMemo(
    () => allContent.filter((item) => item.kind === "ASSESSMENT"),
    [allContent],
  );

  const exerciseTopics = useMemo(() => {
    const set = new Set<string>();
    for (const item of exercises) {
      if (item.topicName) set.add(item.topicName);
    }
    return [...set];
  }, [exercises]);

  const exerciseSkills = useMemo(() => {
    const map = new Map<
      string,
      { skillCode: string; skillName: string; topicName: string; count: number }
    >();
    for (const item of exercises) {
      const code = item.skillCode ?? "KHAC";
      const current = map.get(code);
      if (current) current.count += 1;
      else {
        map.set(code, {
          skillCode: code,
          skillName: item.skillName ?? item.lessonTitle ?? "Kỹ năng khác",
          topicName: item.topicName ?? "Khác",
          count: 1,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.skillCode.localeCompare(b.skillCode));
  }, [exercises]);

  useEffect(() => {
    if (assignMode === "NEW_ASSESSMENT" && !assessmentSkillCode && exerciseSkills.length) {
      const eligible =
        exerciseSkills.find(
          (skill) => skill.count >= 5 && !ELEVEN_QUESTION_SKILLS.has(skill.skillCode),
        ) ?? exerciseSkills[0];
      if (eligible) setAssessmentSkillCode(eligible.skillCode);
    }
  }, [assignMode, assessmentSkillCode, exerciseSkills]);

  const practiceGroupedExercises = useMemo(() => {
    const keyword = practiceSearch.trim().toLowerCase();
    const groups = new Map<
      string,
      { key: string; label: string; topicName: string; items: TeacherContent[] }
    >();
    for (const item of exercises) {
      if (practiceTopicFilter !== "ALL" && (item.topicName ?? "Khác") !== practiceTopicFilter) {
        continue;
      }
      if (practiceSkillFilter !== "ALL" && (item.skillCode ?? "KHAC") !== practiceSkillFilter) {
        continue;
      }
      if (
        keyword &&
        !`${item.title} ${item.code} ${item.skillCode ?? ""} ${item.lessonTitle ?? ""}`
          .toLowerCase()
          .includes(keyword)
      ) {
        continue;
      }
      const key = item.lessonCode ?? item.skillCode ?? "KHAC";
      const label = item.skillCode
        ? item.skillName ?? item.lessonTitle ?? "Kỹ năng khác"
        : (item.lessonTitle ?? "Bài tập khác");
      const existing = groups.get(key);
      if (existing) existing.items.push(item);
      else {
        groups.set(key, {
          key,
          label,
          topicName: item.topicName ?? "Khác",
          items: [item],
        });
      }
    }
    return [...groups.values()];
  }, [exercises, practiceSearch, practiceSkillFilter, practiceTopicFilter]);

  const assessmentSkillExercises = useMemo(
    () =>
      exercises.filter(
        (item) => (item.skillCode ?? "KHAC") === assessmentSkillCode,
      ),
    [assessmentSkillCode, exercises],
  );

  const selectedContentItems = useMemo(() => {
    // Exercises, assessments and materials number their ids separately, so the id alone can match the wrong item.
    const wanted = assignMode === "EXISTING_ASSESSMENT" ? "ASSESSMENT" : "EXERCISE";
    const byId = new Map(allContent.filter((item) => item.kind === wanted).map((item) => [item.id, item]));
    return contentIds
      .map((id) => byId.get(id))
      .filter((item): item is TeacherContent => Boolean(item));
  }, [allContent, contentIds, assignMode]);

  const filteredAssignments = useMemo(() => allAssignments.filter((item) => {
    if (assignedKindFilter !== "ALL" && assignmentGroup(item) !== assignedKindFilter) return false;
    if (assignedDueFilter === "ALL") return true;
    if (assignedDueFilter === "NO_DUE") return item.dueAt === null;
    if (!item.dueAt) return false;
    const dueTime = new Date(item.dueAt).getTime();
    if (assignedDueFilter === "OVERDUE") return dueTime < Date.now();
    return dueTime >= Date.now() && dueTime - Date.now() <= 3 * 86_400_000;
  }), [allAssignments, assignedKindFilter, assignedDueFilter]);
  const isEnded = (item: (typeof allAssignments)[number]) => item.status === "CLOSED" || (item.dueAt !== null && new Date(item.dueAt).getTime() < Date.now());
  const openAssignments = filteredAssignments.filter((item) => !isEnded(item));
  const endedAssignments = filteredAssignments.filter(isEnded);
  const unavailable = (item: (typeof allAssignments)[number]) => Boolean(item.availableFrom && new Date(item.availableFrom).getTime() > Date.now())
    || Boolean(item.dueAt && new Date(item.dueAt).getTime() <= Date.now());
  const campusAssignments = allAssignments.filter((item) => campusAssignmentFilter === "ALL"
    || (campusAssignmentFilter === "UNAVAILABLE" ? unavailable(item) : assignmentGroup(item) === campusAssignmentFilter));
  // Assigned work is listed under its chủ đề; with "Tất cả" the topics nothing was assigned in are shown too, so gaps are visible.
  const campusTopics = groupAssignmentsByTopic(campusAssignments, allAssignments, allContent, allCurriculum, campusAssignmentFilter === "ALL");

  async function action(work: () => Promise<unknown>, successText = "Đã lưu thành công.") {
    setNotice("");
    setNoticeIsError(false);
    setBusy(true);
    try {
      await work();
      await cache.invalidateQueries({ queryKey: ["teacher"] });
      setNotice(successText);
    } catch (error) {
      if (error instanceof SimilarAssignmentConfirmationRequired) {
        setSimilarAssignment(error);
        return;
      }
      setNoticeIsError(true);
      setNotice(message(error));
    } finally {
      setBusy(false);
    }
  }

  function toggleId(ids: number[], value: number, update: (next: number[]) => void) {
    update(ids.includes(value) ? ids.filter((id) => id !== value) : [...ids, value]);
  }

  function switchAssignMode(next: AssignMode) {
    setAssignMode(next);
    setContentIds([]);
    if (next === "NEW_ASSESSMENT" && !assessmentSkillCode && exerciseSkills.length) {
      const eligible =
        exerciseSkills.find(
          (skill) => skill.count >= 5 && !ELEVEN_QUESTION_SKILLS.has(skill.skillCode),
        ) ?? exerciseSkills[0];
      if (eligible) setAssessmentSkillCode(eligible.skillCode);
    }
  }

  function selectAllInGroup(items: TeacherContent[]) {
    const groupIds = items.map((item) => item.id);
    const allSelected = groupIds.every((id) => contentIds.includes(id));
    if (allSelected) {
      setContentIds((current) => current.filter((id) => !groupIds.includes(id)));
    } else {
      setContentIds((current) => [...new Set([...current, ...groupIds])]);
    }
  }

  function pickErrorGroup(lessonId: string) {
    const group = errorGroups.find((item) => String(item.lessonId) === lessonId);
    if (!group) return;
    const enrolled = new Set(allStudents.map((student) => student.id));
    setStudentIds(group.students.map((student) => student.id).filter((id) => enrolled.has(id)));
  }

  function toggleAllStudents() {
    const allIds = allStudents.map((student) => student.id);
    if (allIds.length > 0 && allIds.every((id) => studentIds.includes(id))) {
      setStudentIds([]);
    } else {
      setStudentIds(allIds);
    }
  }

  async function createClass(event: FormEvent) {
    event.preventDefault();
    await action(async () => {
      const created = await teacherApi.createClass({
        name,
        gradeId: createGradeId,
        schoolYear: year || undefined,
      });
      // The class list must already contain the new class, or the header context falls back to the first class.
      await cache.invalidateQueries({ queryKey: ["teacher", "classes"] });
      setClassId(created.id);
      setName("");
      setYear("");
      setShowCreateClass(false);
      setActiveTab("students");
      if (inCampus) navigate("/teacher/students");
    }, "Đã tạo lớp học mới.");
  }

  async function enroll(event: FormEvent) {
    event.preventDefault();
    if (classId === null) return;
    await action(async () => {
      await teacherApi.enroll(classId, username);
      setUsername("");
      if (inCampus && section === "students") setShowEnrollment(false);
    }, "Đã thêm học sinh vào lớp.");
  }

  function clearAssignmentForm() {
    setTitle("");
    setDescription("");
    setContentIds([]);
    setAssignmentLessonCode(undefined);
    setStudentIds([]);
    setAvailableFrom("");
    setDueAt("");
    setEditingAssignmentId(null);
    setActiveTab("assigned");
  }

  async function assign(event: FormEvent) {
    event.preventDefault();
    if (classId === null) return;
    await action(async () => {
      const start = availableFrom ? new Date(availableFrom).toISOString() : undefined;
      const due = dueAt ? new Date(dueAt).toISOString() : undefined;
      const desc = description.trim() || undefined;
      if (editingAssignmentId !== null) {
        await confirmSimilarAssignment((confirmed) => teacherApi.updatePracticeAssignment(
          editingAssignmentId,
          { classroomId: classId, title, description: desc, contentIds, studentIds,
            availableFrom: start, dueAt: due },
          confirmed,
        ));
      } else if (assignMode === "NEW_ASSESSMENT") {
        if (!due) throw new Error("Cần chọn hạn hoàn thành.");
        await confirmSimilarAssignment((confirmed) => teacherApi.createAssessment({
          classroomId: classId,
          title,
          description: desc,
          exerciseIds: contentIds,
          studentIds,
          availableFrom: start,
          dueAt: due,
        }, confirmed));
      } else {
        await confirmSimilarAssignment((confirmed) => teacherApi.createAssignment({
          classroomId: classId,
          title,
          description: desc,
          kind: assignMode === "PRACTICE" ? "PRACTICE" : "ASSESSMENT",
          contentIds,
          studentIds,
          availableFrom: start,
          dueAt: due,
        }, confirmed));
      }
      clearAssignmentForm();
    }, "Đã giao bài thành công.");
  }

  function beginPracticeEdit(item: (typeof allAssignments)[number]) {
    setEditingAssignmentId(item.id);
    setAssignMode("PRACTICE");
    setTitle(item.title);
    setDescription(item.description ?? "");
    setContentIds(item.contentIds);
    setStudentIds(item.studentIds);
    setAvailableFrom(localDateTimeInput(item.availableFrom));
    setDueAt(localDateTimeInput(item.dueAt));
    setNotice("");
    setActiveTab("assign");
  }

  function cancelPracticeEdit() {
    setEditingAssignmentId(null);
    setTitle("");
    setDescription("");
    setContentIds([]);
    setStudentIds([]);
    setAvailableFrom("");
    setDueAt("");
    setActiveTab("assigned");
  }

  function closePractice(item: (typeof allAssignments)[number]) {
    setAssignmentToClose(item.id);
  }

  const requiresDueAt = assignMode !== "PRACTICE";
  const contentRequirementMet =
    assignMode === "NEW_ASSESSMENT"
      ? contentIds.length === 5
      : assignMode === "EXISTING_ASSESSMENT"
        ? contentIds.length === 1
        : contentIds.length >= 1;

  const missingHints: string[] = [];
  if (!title.trim()) missingHints.push("nhập tiêu đề");
  if (!contentRequirementMet) {
    missingHints.push(
      assignMode === "NEW_ASSESSMENT"
        ? `chọn đủ 5 câu hỏi (hiện ${contentIds.length}/5)`
        : assignMode === "EXISTING_ASSESSMENT"
          ? "chọn 1 bài kiểm tra"
          : "chọn ít nhất 1 bài tập",
    );
  }
  if (!studentIds.length) missingHints.push("chọn ít nhất 1 học sinh");
  if (requiresDueAt && !dueAt) missingHints.push("chọn hạn hoàn thành");

  const canSubmitAssignment = !busy && missingHints.length === 0;
  const shouldShowCreateForm =
    showCreateClass || (!data.classes.isLoading && !data.classes.data?.length);

  function renderAssignmentCard(item: (typeof allAssignments)[number]) {
    const skillName = allContent.find((content) => item.contentIds.includes(content.id))?.skillName;
    const due = item.dueAt ? new Date(item.dueAt) : null;
    const pastDue = due && due.getTime() < Date.now();
    const dueText = due ? `Hạn ${due.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}` : "Không đặt hạn";
    const actions = item.kind === "PRACTICE" && item.status === "PUBLISHED";
    return <article id={`assignment-${item.id}`} key={item.id} className="teacher-assigned-card">
      <div className="teacher-assigned-head"><div><span className={`teacher-kind-badge teacher-kind-badge--${assignmentGroup(item) === "ASSESSMENT" ? "assessment" : assignmentGroup(item) === "REVIEW" ? "review" : "exercise"}`}>{ASSIGNMENT_GROUP_LABEL[assignmentGroup(item)]}</span><strong>{stripSkillCode(item.title)}</strong>{skillName && <span className="tc-assignment-skill">{stripSkillCode(skillName)}</span>}</div>
        <small className="teacher-muted" title={item.dueAt ?? undefined}>👥 {item.studentIds.length} · {dueText} {pastDue && <span className="tc-assignment-overdue">Quá hạn</span>}</small>
      </div>
      {item.description?.trim() && !item.description.trim().startsWith("Con tự làm bài kiểm tra để cô xem mình đã hiểu đến đâu") && <p className="teacher-assigned-desc">{item.description}</p>}
      <AssignmentStatus id={item.id} dueAt={item.dueAt} />
      {actions && <><div className="teacher-assigned-actions"><button className="button button--secondary" type="button" onClick={() => beginPracticeEdit(item)}>Sửa bài</button><button className="button button--secondary" type="button" onClick={() => void closePractice(item)}>Ngừng giao</button></div><details className="tc-assignment-menu"><summary aria-label="Hành động bài đã giao">⋯</summary><button type="button" onClick={() => beginPracticeEdit(item)}>Sửa bài</button><button type="button" onClick={() => void closePractice(item)}>Ngừng giao</button></details></>}
      {item.status === "CLOSED" && <small className="teacher-muted">Đã ngừng giao</small>}
    </article>;
  }

  function renderCampusAssignmentCard(item: (typeof allAssignments)[number], index: number) {
    const cats: MiniCatVariant[] = ["catemy", "orange", "pinkpatch", "yellow", "blue", "black"];
    const now = Date.now();
    const upcoming = item.status !== "CLOSED" && Boolean(item.availableFrom && new Date(item.availableFrom).getTime() > now);
    const expired = Boolean(item.dueAt && new Date(item.dueAt).getTime() <= now);
    const status = item.status === "CLOSED" ? "Đã ngừng giao" : expired ? "Hết hạn" : upcoming ? "Sắp mở" : "Đang mở";
    const date = (value: string | null) => value ? new Date(value).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Không giới hạn";
    const open = selectedAssignment === item.id;
    return <article key={item.id} id={`assignment-${item.id}`} className={`sav4-card tc-assignment-v4${unavailable(item) || item.status === "CLOSED" ? " is-unavailable" : ""}`}>
      <button type="button" className="tc-assignment-v4-main" aria-expanded={open} onClick={() => setSelectedAssignment(open ? null : item.id)}><span className="sav4-card-top"><CatemyMiniCatSvg variant={cats[index % cats.length]} className="sav4-card-cat"/><span className="sav4-card-badges">
        <span className={`sav4-pill${assignmentGroup(item) === "ASSESSMENT" ? " sav4-pill--assessment" : assignmentGroup(item) === "REVIEW" ? " sav4-pill--review" : ""}`}>{assignmentGroup(item) === "ASSESSMENT" ? <ClipboardCheck aria-hidden="true" size={14}/> : assignmentGroup(item) === "REVIEW" ? <RotateCcw aria-hidden="true" size={14}/> : <Sparkles aria-hidden="true" size={14}/>} {ASSIGNMENT_GROUP_LABEL[assignmentGroup(item)]}</span>
        <span className="sav4-pill sav4-pill--class">{selectedClass?.name}</span><span className="sav4-pill sav4-pill--assigned">Đã giao</span><span className={`sav4-pill ${unavailable(item) || item.status === "CLOSED" ? "sav4-pill--muted" : "sav4-pill--done"}`}>{status}</span>
      </span></span>
      <span className="sav4-card-title">{stripSkillCode(item.title)}</span>
      <span className="sav4-meta">{item.kind === "PRACTICE" && <span><span className="tc-assignment-meta-label">Số câu hỏi</span><strong>{item.contentIds.length} câu</strong></span>}<span><span className="tc-assignment-meta-label"><CalendarClock aria-hidden="true" size={14}/> Ngày giao</span><strong>{date(item.assignedAt)}</strong></span>{item.availableFrom && <span><span className="tc-assignment-meta-label"><CalendarClock aria-hidden="true" size={14}/> Mở từ</span><strong>{date(item.availableFrom)}</strong></span>}<span><span className="tc-assignment-meta-label"><Clock3 aria-hidden="true" size={14}/> Hạn nộp</span><strong>{date(item.dueAt)}</strong></span><span><span className="tc-assignment-meta-label"><Users aria-hidden="true" size={14}/> Học sinh</span><strong>{item.studentIds.length} học sinh</strong></span></span>
      <span className="tc-assignment-v4-button">{open ? "Ẩn tiến độ" : "Xem tiến độ"}</span></button>
      {open && <div className="tc-assignment-v4-detail"><AssignmentStatus id={item.id} dueAt={item.dueAt}/>{item.kind === "PRACTICE" && item.status === "PUBLISHED" && <div className="teacher-assigned-actions"><button className="button button--secondary" type="button" onClick={() => beginPracticeEdit(item)}>Sửa bài</button><button className="button button--secondary" type="button" onClick={() => void closePractice(item)}>Ngừng giao</button></div>}</div>}
    </article>;
  }

  return (
    <Frame>
      <div className={`teacher-core${inCampus && section === "classes" ? " tc-classes" : ""}${inCampus && section === "students" ? " tc-students" : ""}${inCampus && section === "library" ? " tc-library" : ""}${inCampus && section === "assignments" ? " tc-assignments" : ""}`}>
        {inCampus && section && (
          <CorePageHeading section={section} pendingApproval={pendingApproval}
            showCreateClass={showCreateClass} onToggleCreate={() => setShowCreateClass((open) => !open)}
            composing={activeTab === "assign"} studentCount={allStudents.length} onToggleCompose={() => {
              if (activeTab === "assign") {
                setContentIds([]);
                setAssignmentLessonCode(undefined);
                setActiveTab("assigned");
              } else {
                setContentIds([]);
                setAssignmentLessonCode(undefined);
                setAssignMode("PRACTICE");
                setNotice("");
                setActiveTab("assign");
                navigate("/teacher/assignments", { replace: true, state: null });
              }
            }} />
        )}
        {!inCampus && <section className="hero teacher-hero">
          <div>
            <h1>Lớp học của tôi</h1>
            <p>Quản lý lớp, tra cứu chương trình theo chủ đề và giao bài luyện tập / kiểm tra.</p>
          </div>
          {!pendingApproval && (
            <button
              type="button"
              className="button"
              onClick={() => setShowCreateClass((open) => !open)}
            >
              <Plus aria-hidden="true" size={18} />
              {showCreateClass ? "Đóng tạo lớp" : "Tạo lớp mới"}
            </button>
          )}
        </section>}

        {pendingApproval ? (
          <section className="card teacher-panel" role="alert">
            <h2>Tài khoản giáo viên đang chờ phê duyệt</h2>
            <p>
              Quản trị viên cần duyệt tài khoản giáo viên trước khi bạn có thể quản lý lớp học
              hoặc giao bài.
            </p>
          </section>
        ) : (
          <>
            {notice && (
              <p
                role={noticeIsError ? "alert" : "status"}
                className={`teacher-notice ${noticeIsError ? "is-error" : "is-success"}`}
              >
                {notice}
              </p>
            )}
            {data.classes.isLoading && <p>Đang tải lớp học…</p>}
            {data.classes.error && <p role="alert">{message(data.classes.error)}</p>}

            {inCampus && section !== "classes" && !data.classes.isLoading && !data.classes.data?.length && (
              <section className="card teacher-panel tc-empty">
                <h2>Bạn chưa có lớp học nào</h2>
                <p>Tạo lớp trước, sau đó thêm học sinh và giao bài.</p>
                <Link className="button" to="/teacher/classes">Tạo lớp</Link>
              </section>
            )}
            {shouldShowCreateForm && (!inCampus || section === "classes") && (
              <section className={`card teacher-panel${inCampus && section === "classes" ? " tc-classes-form" : ""}`}>
                <h2>{inCampus && section === "classes" && <Sticker name="plus" />}Tạo lớp học mới</h2>
                <form onSubmit={createClass} className="teacher-inline">
                  <label>
                    Tên lớp
                    <input
                      required
                      maxLength={120}
                      placeholder="Ví dụ: Lớp 1A"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </label>
                  {availableGrades.length > 0 && <label>
                    Khối lớp
                    <select
                      required
                      value={createGradeId}
                      onChange={(event) => setGradeId(Number(event.target.value))}
                    >
                      {availableGrades.length > 1 && <option value={0}>Chọn khối lớp</option>}
                      {data.grades.data?.map((grade) => (
                        <option key={grade.id} value={grade.id}>
                          {grade.name}
                        </option>
                      ))}
                    </select>
                  </label>}
                  <label>
                    Năm học (không bắt buộc)
                    <input
                      placeholder="2026-2027"
                      pattern="[0-9]{4}-[0-9]{4}"
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                    />
                  </label>
                  <button className="button" disabled={busy || createGradeId === 0} type="submit">
                    Tạo lớp
                  </button>
                </form>
              </section>
            )}

            {Boolean(data.classes.data?.length) && (!inCampus || section === "classes") && (
              <section className={`card teacher-panel${inCampus && section === "classes" ? " tc-classes-list" : ""}`}>
                <div className="tc-classes-section-heading">
                  <h2>{inCampus && section === "classes" && <Sticker name="school" />}Chọn lớp đang làm việc</h2>
                  {inCampus && section === "classes" && <span className="tc-classes-count">{data.classes.data?.length} lớp học</span>}
                </div>
                <div className="teacher-class-grid">
                  {data.classes.data?.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`teacher-class-card ${item.id === classId ? "is-selected" : ""}`}
                      onClick={() => {
                        setClassId(item.id);
                        setContentIds([]);
                        setStudentIds([]);
                        setAssessmentSkillCode("");
                        if (inCampus && section === "classes") navigate("/teacher/students");
                      }}
                    >
                      {inCampus && section === "classes" && <TeacherCat seed={item.id} />}
                      <strong>{item.name}</strong>
                      <span>
                        {item.studentCount} học sinh{item.schoolYear ? ` · ${item.schoolYear}` : ""}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {selectedClass && (
              <>
                {!inCampus && <nav
                  className="teacher-workspace-tabs"
                  aria-label="Khu vực làm việc của lớp"
                >
                  <button
                    type="button"
                    className={activeTab === "students" ? "is-active" : ""}
                    onClick={() => setActiveTab("students")}
                  >
                    <Users aria-hidden="true" size={17} />
                    <span>Học sinh & Lớp</span>
                    <em>{allStudents.length}</em>
                  </button>
                  <button
                    type="button"
                    className={activeTab === "curriculum" ? "is-active" : ""}
                    onClick={() => setActiveTab("curriculum")}
                  >
                    <BookOpen aria-hidden="true" size={17} />
                    <span>Chương trình & Học liệu</span>
                    <em>{allCurriculum.length}</em>
                  </button>
                  <button
                    type="button"
                    className={activeTab === "assign" ? "is-active" : ""}
                    onClick={() => setActiveTab("assign")}
                  >
                    <Sparkles aria-hidden="true" size={17} />
                    <span>Giao bài</span>
                  </button>
                  <button
                    type="button"
                    className={activeTab === "assigned" ? "is-active" : ""}
                    onClick={() => setActiveTab("assigned")}
                  >
                    <ClipboardList aria-hidden="true" size={17} />
                    <span>Bài đã giao</span>
                    <em>{allAssignments.length}</em>
                  </button>
                </nav>}

                {activeTab === "students" && (
                  <div className="teacher-tab-stack">
                    {(!inCampus || section === "classes") && <section className={`card teacher-panel${inCampus && section === "classes" ? " tc-classes-details" : ""}`}>
                      <h2>{inCampus && section === "classes" && <Sticker name="tasks" />}Thông tin lớp</h2>
                      <form
                        className="teacher-inline"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void action(
                            () =>
                              teacherApi.updateClass(selectedClass.id, {
                                name: editName,
                                schoolYear: editYear || undefined,
                              }),
                            "Đã cập nhật thông tin lớp.",
                          );
                        }}
                      >
                        <label>
                          Tên lớp
                          <input
                            required
                            maxLength={120}
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                          />
                        </label>
                        <label>
                          Năm học
                          <input
                            placeholder="2026-2027"
                            pattern="[0-9]{4}-[0-9]{4}"
                            value={editYear}
                            onChange={(event) => setEditYear(event.target.value)}
                          />
                        </label>
                        <button className="button" disabled={busy} type="submit">
                          Lưu lớp
                        </button>
                      </form>
                    </section>}

                    {(!inCampus || section === "students") && <section className={`card teacher-panel${inCampus && section === "students" ? " tc-students-panel" : ""}`}>
                      {inCampus && section === "students" && <section className="tc-student-class-summary" aria-label="Thông tin lớp">
                        <div className="tc-student-class-copy">
                          <span className="tc-student-class-icon"><Users aria-hidden="true" size={22} /></span>
                          <div><strong>{selectedClass.name}</strong><div className="tc-student-class-chips">
                            <span>{data.grades.data?.find((grade) => grade.id === selectedClass.gradeId)?.name ?? "Khối lớp"}</span>
                            <span>{selectedClass.schoolYear ?? "Chưa đặt năm học"}</span>
                            <span>{allStudents.length} học sinh</span>
                          </div></div>
                        </div>
                        <AvatarStack names={allStudents.map((student) => student.fullName)} label="Học sinh trong lớp" />
                      </section>}
                      <div className="teacher-panel-header">
                        <div>
                          <h2>{inCampus && section === "students" && <Sticker name="kids" />}{inCampus && section === "students" ? "Danh sách học sinh" : `${selectedClass.name} · Danh sách học sinh (${allStudents.length})`}</h2>
                        </div>
                        {inCampus && section === "students" && <button className="button tc-students-add" type="button" onClick={() => setShowEnrollment((open) => !open)}>
                          <Plus aria-hidden="true" size={18} />{showEnrollment ? "Đóng" : "Thêm học sinh"}
                        </button>}
                      </div>
                      {(!inCampus || section !== "students" || showEnrollment) && <form className={`teacher-inline${inCampus && section === "students" ? " tc-students-enroll" : ""}`} onSubmit={enroll}>
                        <label>
                          Thêm học sinh bằng tên đăng nhập (username)
                          <input
                            required
                            placeholder="Ví dụ: minh_anh01"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                          />
                        </label>
                        <button className="button" type="submit" disabled={busy}>
                          Thêm học sinh
                        </button>
                      </form>}
                      {(!inCampus || section !== "students" || showEnrollment) && <small className="teacher-muted">
                        Chỉ cần tài khoản học sinh đã kích hoạt & xác thực email (không bắt buộc
                        gán sẵn khối lớp).
                      </small>}
                      {data.students.error && (
                        <p role="alert">{message(data.students.error)}</p>
                      )}
                      {data.students.isLoading ? (
                        <p>Đang tải học sinh…</p>
                      ) : !allStudents.length ? (
                        inCampus && section === "students" ? <div className="tc-students-empty"><img src={teacherCat} alt=""/><p>Lớp chưa có học sinh. Bấm 'Thêm học sinh' và nhập tên đăng nhập của bé.</p></div>
                          : <p className="teacher-empty">Lớp chưa có học sinh nào.</p>
                      ) : (
                        <>
                          {inCampus && section === "students" && <div className="tc-students-controls">
                            <label className="tc-students-search"><Search aria-hidden="true" size={18}/><input type="search" placeholder="Tìm học sinh…" aria-label="Tìm học sinh theo tên hoặc tên đăng nhập" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)}/></label>
                            <div className="tc-students-filters" role="group" aria-label="Lọc học sinh">
                              {([ ["ALL", "Tất cả"], ["ATTENTION", "Cần chú ý"], ["NOT_STARTED", "Chưa bắt đầu"] ] as const).map(([key, label]) => <button key={key} type="button" className={studentFilter === key ? "is-active" : ""} aria-pressed={studentFilter === key} onClick={() => setStudentFilter(key)}>{label}</button>)}
                            </div>
                          </div>}
                          {classProgress.error && inCampus && section === "students" && <p role="alert">Không tải được tiến độ học sinh: {message(classProgress.error)}</p>}
                          {overdueStatusQueries.some((query) => query.error) && inCampus && section === "students" && <p role="alert">Không tải được trạng thái một số bài đã giao; huy hiệu cần chú ý có thể chưa đầy đủ.</p>}
                          {inCampus && section === "students" ? <ul className="tc-students-grid">
                            {visibleStudents.map((student) => {
                              const progress = progressByStudent.get(student.id);
                              const needsAttention = overdueStudentIds.has(student.id) || (progress?.assessmentAccuracyPercent !== null && progress?.assessmentAccuracyPercent !== undefined && progress.assessmentAccuracyPercent < 50);
                              const notStarted = Boolean(progress && progress.practiceAttempts === 0 && progress.assessedSkills === 0 && progress.completedWork === 0);
                              const completion = progress && progress.assignedWork > 0 ? Math.round(progress.completedWork / progress.assignedWork * 100) : 0;
                              return <li key={student.id}>
                                <article className="tc-student-card">
                                  <Link className="tc-student-card-open" to={`/teacher/students/${student.id}/learning`} state={{ from: `${location.pathname}${location.search}` }} aria-label={`Mở hồ sơ học tập của ${student.fullName}`}>
                                    <div className="tc-student-identity"><TeacherCat seed={student.id} className="tv4-cat tc-students-cat" /><span className="tc-students-person-copy"><strong>{displayStudentName(student.fullName)}</strong></span>
                                      {needsAttention && <span className="tc-student-badge is-attention">Cần chú ý</span>}{!needsAttention && notStarted && <span className="tc-student-badge">Chưa bắt đầu</span>}
                                    </div>
                                    <div className="tc-student-metrics">
                                      <span><ClipboardCheck aria-hidden="true" size={15}/> {progress ? `${progress.completedWork}/${progress.assignedWork} bài` : classProgress.isLoading ? "Đang tải…" : "—"}</span>
                                      {progress?.assignedWork ? <span className="tc-student-progress" role="img" aria-label={`Hoàn thành ${completion}% bài được giao`}><i style={{ width: `${completion}%` }}/></span> : null}
                                      <span><Award aria-hidden="true" size={15}/> {progress ? `${progress.masteredSkills} kỹ năng thành thạo` : "—"}</span>
                                      <span><Sparkles aria-hidden="true" size={15}/> {progress?.practiceAccuracyPercent !== null && progress?.practiceAccuracyPercent !== undefined ? `${progress.practiceAccuracyPercent}% câu đúng` : "—"}</span>
                                    </div>
                                  </Link>
                                  <details className="tc-student-menu"><summary aria-label={`Tùy chọn của ${student.fullName}`}><MoreHorizontal aria-hidden="true" size={20}/></summary><button type="button" disabled={busy} onClick={() => setStudentToRemove({ id: student.id, name: student.fullName })}>Rời lớp</button></details>
                                </article>
                              </li>;
                            })}
                            {!visibleStudents.length && <li className="tc-students-no-results">Không tìm thấy học sinh phù hợp.</li>}
                          </ul> : <ul className="teacher-list tc-students-list">
                            {allStudents.map((student) => <li key={student.id}>
                              <span className="tc-students-person"><span className="tc-students-person-copy"><strong>{student.fullName}</strong><small>@{student.username}</small></span></span>
                              <button type="button" disabled={busy} onClick={() => setStudentToRemove({ id: student.id, name: student.fullName })}>Rời lớp</button>
                            </li>)}
                          </ul>}
                        </>
                      )}
                    </section>}
                  </div>
                )}

                {activeTab === "curriculum" && (inCampus && section === "library" ? <TeacherLibraryCampus curriculum={allCurriculum} content={allContent} classId={classId ?? 0} loading={data.curriculum.isLoading || data.content.isLoading} error={data.curriculum.error ? message(data.curriculum.error) : data.content.error ? message(data.content.error) : undefined} renderPreview={(id) => <MaterialPreviewDetails classId={classId ?? 0} materialId={id} initiallyOpen />} renderContentPreview={(item) => <ContentPreviewDetails classId={classId ?? 0} item={item} initiallyOpen />} renderPracticePreview={(items) => <PracticePreviewDetails classId={classId ?? 0} items={items}/>} /> : <LibraryExplorer curriculum={allCurriculum} content={allContent} classId={classId ?? 0} loading={data.curriculum.isLoading || data.content.isLoading} error={data.curriculum.error ? message(data.curriculum.error) : data.content.error ? message(data.content.error) : undefined} renderPreview={(id) => <MaterialPreviewDetails classId={classId ?? 0} materialId={id} />} renderContentPreview={(item) => <ContentPreviewDetails classId={classId ?? 0} item={item} />} />)}

                {activeTab === "assign" && inCampus && section === "assignments" && editingAssignmentId === null && contentIds.length === 0 ? (
                  <div className="tc-assignments-catalog">
                    <TeacherLibraryCampus
                      curriculum={allCurriculum}
                      content={allContent}
                      classId={classId ?? 0}
                      loading={data.curriculum.isLoading || data.content.isLoading}
                      error={data.curriculum.error ? message(data.curriculum.error) : data.content.error ? message(data.content.error) : undefined}
                      renderPreview={(id) => <MaterialPreviewDetails classId={classId ?? 0} materialId={id} initiallyOpen />}
                      renderContentPreview={(item) => <ContentPreviewDetails classId={classId ?? 0} item={item} initiallyOpen />}
                      renderPracticePreview={(items) => <PracticePreviewDetails classId={classId ?? 0} items={items} />}
                      assignmentFlow
                      onSelectAssignmentContent={(kind, lessonCode, ids) => {
                        setAssignMode(kind === "PRACTICE" ? "PRACTICE" : "EXISTING_ASSESSMENT");
                        setAssignmentLessonCode(lessonCode);
                        setContentIds(ids);
                        setNotice("");
                      }}
                    />
                  </div>
                ) : activeTab === "assign" && (
                  <section className={`card teacher-panel${inCampus && section === "assignments" ? " tc-assignments-compose" : ""}`}>
                    <h2>{editingAssignmentId === null ? "Tạo và giao bài" : "Chỉnh sửa bài luyện tập"} cho {selectedClass.name}</h2>

                    {editingAssignmentId !== null && (
                      <p className="teacher-muted" role="status">
                        Câu hỏi, người nhận và thời gian chỉ có thể thay đổi trước lượt làm đầu tiên. Sau đó hệ thống giữ nguyên nội dung để bảo toàn lịch sử.
                      </p>
                    )}
                    {(!inCampus || editingAssignmentId !== null) && editingAssignmentId === null && <div className="teacher-mode-grid" role="radiogroup" aria-label="Chọn hình thức giao bài">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={assignMode === "PRACTICE"}
                        className={`teacher-mode-card ${assignMode === "PRACTICE" ? "is-selected" : ""}`}
                        onClick={() => switchAssignMode("PRACTICE")}
                      >
                        <Sparkles aria-hidden="true" size={20} />
                        <strong>Giao bài luyện tập</strong>
                        <small>Chọn 1 hoặc nhiều bài tập theo chủ đề / kỹ năng</small>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={assignMode === "EXISTING_ASSESSMENT"}
                        className={`teacher-mode-card ${assignMode === "EXISTING_ASSESSMENT" ? "is-selected" : ""}`}
                        onClick={() => switchAssignMode("EXISTING_ASSESSMENT")}
                      >
                        <ClipboardCheck aria-hidden="true" size={20} />
                        <strong>Giao bài kiểm tra có sẵn</strong>
                        <small>Chọn 1 bài kiểm tra đã xuất bản cho khối lớp</small>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={assignMode === "NEW_ASSESSMENT"}
                        className={`teacher-mode-card ${assignMode === "NEW_ASSESSMENT" ? "is-selected" : ""}`}
                        onClick={() => switchAssignMode("NEW_ASSESSMENT")}
                      >
                        <Plus aria-hidden="true" size={20} />
                        <strong>Tạo bài kiểm tra 5 câu</strong>
                        <small>Chọn 1 kỹ năng rồi chọn đúng 5 câu hỏi đã duyệt</small>
                      </button>
                    </div>}

                    {inCampus && editingAssignmentId === null ? <TeacherLessonAssignment curriculum={allCurriculum} content={allContent} classes={data.classes.data ?? []} selectedClassId={classId ?? 0} studentCount={allStudents.length} busy={busy} initialLessonCode={assignmentLessonCode ?? selectedContentItems[0]?.lessonCode ?? undefined} initialKind={assignMode === "EXISTING_ASSESSMENT" ? "ASSESSMENT" : "PRACTICE"} initialContentIds={contentIds} onClassChange={(nextClassId) => { setClassId(nextClassId); setAssignmentLessonCode(undefined); setContentIds([]); }} onChooseFromLibrary={() => { setAssignmentLessonCode(undefined); setContentIds([]); setNotice(""); }} onAssign={(kind, generatedTitle, ids, due) => {
                      if (classId === null) return;
                      void action(async () => {
                        await confirmSimilarAssignment((confirmed) => teacherApi.createAssignment({ classroomId: classId, title: generatedTitle, kind, contentIds: ids, studentIds: allStudents.map((student) => student.id), dueAt: new Date(due).toISOString() }, confirmed));
                        clearAssignmentForm();
                      }, "Đã giao bài cho lớp.");
                    }}/> : <form onSubmit={assign} className="teacher-form">
                      <div className="teacher-two-col">
                        <label>
                          Tiêu đề bài giao
                          <input
                            required
                            maxLength={150}
                            placeholder={
                              assignMode === "PRACTICE"
                                ? "Ví dụ: Luyện tập đếm và cộng tuần 2"
                                : "Ví dụ: Kiểm tra kỹ năng đếm số"
                            }
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                          />
                        </label>
                        <label>
                          Ghi chú cho học sinh (không bắt buộc)
                          <input
                            maxLength={1000}
                            placeholder="Ví dụ: Em làm chậm và đếm kỹ nhé"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                          />
                        </label>
                      </div>

                      {assignMode === "PRACTICE" && (
                        <fieldset className="teacher-picker-box">
                          <legend>
                            Chọn bài tập luyện tập (đã chọn {contentIds.length} bài)
                          </legend>

                          <div className="teacher-filter-row">
                            <select
                              aria-label="Lọc bài tập theo chủ đề"
                              value={practiceTopicFilter}
                              onChange={(event) => {
                                setPracticeTopicFilter(event.target.value);
                                setPracticeSkillFilter("ALL");
                              }}
                            >
                              <option value="ALL">Tất cả chủ đề</option>
                              {exerciseTopics.map((topic) => (
                                <option key={topic} value={topic}>
                                  {topic}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Lọc bài tập theo kỹ năng"
                              value={practiceSkillFilter}
                              onChange={(event) => setPracticeSkillFilter(event.target.value)}
                            >
                              <option value="ALL">Tất cả kỹ năng</option>
                              {exerciseSkills
                                .filter(
                                  (skill) =>
                                    practiceTopicFilter === "ALL" ||
                                    skill.topicName === practiceTopicFilter,
                                )
                                .map((skill) => (
                                  <option key={skill.skillCode} value={skill.skillCode}>
                                    {skill.skillName} ({skill.count})
                                  </option>
                                ))}
                            </select>
                            <input
                              type="search"
                              placeholder="Tìm bài tập…"
                              value={practiceSearch}
                              onChange={(event) => setPracticeSearch(event.target.value)}
                            />
                          </div>

                          {selectedContentItems.length > 0 && (
                            <div className="teacher-selected-bar" aria-label="Bài tập đã chọn">
                              {selectedContentItems.map((item) => (
                                <span key={item.id} className="teacher-selected-chip">
                                  <span>
                                    {item.skillName ? `${item.skillName} · ` : ""}
                                    {item.title}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Bỏ chọn ${item.title}`}
                                    onClick={() => toggleId(contentIds, item.id, setContentIds)}
                                  >
                                    <X aria-hidden="true" size={14} />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}

                          {!practiceGroupedExercises.length ? (
                            <p className="teacher-empty">Không có bài tập phù hợp với bộ lọc.</p>
                          ) : (
                            <div className="teacher-picker-scroll">
                              {practiceGroupedExercises.map((group) => {
                                const allGroupSelected = group.items.every((item) =>
                                  contentIds.includes(item.id),
                                );
                                return (
                                  <div key={group.key} className="teacher-picker-group">
                                    <div className="teacher-picker-group-head">
                                      <div>
                                        <strong>{group.label}</strong>
                                        <small>{group.topicName}</small>
                                      </div>
                                      <button
                                        type="button"
                                        className="teacher-link-btn"
                                        onClick={() => selectAllInGroup(group.items)}
                                      >
                                        {allGroupSelected ? "Bỏ chọn nhóm" : "Chọn cả nhóm"}
                                      </button>
                                    </div>
                                    <div className="teacher-picker-items">
                                      {group.items.map((item) => {
                                        const checked = contentIds.includes(item.id);
                                        return (
                                          <label
                                            key={item.id}
                                            className={`teacher-pick-item ${checked ? "is-checked" : ""}`}
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() =>
                                                toggleId(contentIds, item.id, setContentIds)
                                              }
                                            />
                                            <span className="teacher-pick-copy">
                                              <strong>{item.title}</strong>
                                              <small>
                                                {item.exerciseType ? formatExerciseType(item.exerciseType) : "Bài tập"}
                                              </small>
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </fieldset>
                      )}

                      {assignMode === "EXISTING_ASSESSMENT" && (
                        <fieldset className="teacher-picker-box">
                          <legend>Chọn 1 bài kiểm tra đã xuất bản</legend>
                          {!publishedAssessments.length ? (
                            <p className="teacher-empty">
                              Chưa có bài kiểm tra xuất bản cho khối lớp này. Bạn có thể chuyển sang
                              chế độ <strong>Tạo bài kiểm tra 5 câu</strong>.
                            </p>
                          ) : (
                            <div className="teacher-assessment-cards">
                              {publishedAssessments.map((item) => {
                                const checked = contentIds.includes(item.id);
                                return (
                                  <label
                                    key={item.id}
                                    className={`teacher-pick-item ${checked ? "is-checked" : ""}`}
                                  >
                                    <input
                                      type="radio"
                                      name="existing-assessment"
                                      checked={checked}
                                      onChange={() => setContentIds([item.id])}
                                    />
                                    <span className="teacher-pick-copy">
                                      <strong>{item.title}</strong>
                                      <small>
                                        {item.skillName ?? "Bài kiểm tra"}
                                        {formatActiveSet(item) ? ` · ${formatActiveSet(item)}` : ""}
                                      </small>
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </fieldset>
                      )}

                      {assignMode === "NEW_ASSESSMENT" && (
                        <fieldset className="teacher-picker-box">
                          <legend>Tạo bài kiểm tra mới từ 5 câu hỏi cùng 1 kỹ năng</legend>
                          <div className="teacher-assessment-builder-head">
                            <label>
                              Bước 1 · Chọn kỹ năng của bài kiểm tra
                              <select
                                value={assessmentSkillCode}
                                onChange={(event) => {
                                  setAssessmentSkillCode(event.target.value);
                                  setContentIds([]);
                                }}
                              >
                                {!exerciseSkills.length && (
                                  <option value="">Chưa có kỹ năng khả dụng</option>
                                )}
                                {exerciseSkills.map((skill) => (
                                  <option key={skill.skillCode} value={skill.skillCode}>
                                    {skill.skillName} (
                                    {ELEVEN_QUESTION_SKILLS.has(skill.skillCode)
                                      ? "dùng đề chuẩn 11 câu có sẵn"
                                      : `${skill.count} câu hỏi`}
                                    )
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div
                              className={`teacher-five-counter ${contentIds.length === 5 ? "is-ready" : ""}`}
                              aria-live="polite"
                            >
                              <CheckCircle2 aria-hidden="true" size={18} />
                              <strong>{contentIds.length} / 5 câu hỏi</strong>
                              <div className="teacher-five-bar">
                                <span style={{ width: `${(contentIds.length / 5) * 100}%` }} />
                              </div>
                            </div>
                          </div>

                          {ELEVEN_QUESTION_SKILLS.has(assessmentSkillCode) ? (
                            <div role="alert" className="teacher-empty">
                              <p>
                                Kỹ năng Đọc số và Viết số trong phạm vi 10 yêu cầu đủ 11 câu chuẩn
                                (0–10) nên không tạo dạng 5 câu.
                              </p>
                              <button
                                type="button"
                                className="teacher-link-btn"
                                onClick={() => switchAssignMode("EXISTING_ASSESSMENT")}
                              >
                                Chuyển sang Giao bài kiểm tra có sẵn
                              </button>
                            </div>
                          ) : assessmentSkillExercises.length < 5 ? (
                            <p role="alert" className="teacher-empty">
                              Kỹ năng này mới có {assessmentSkillExercises.length} câu hỏi đã duyệt
                              (cần tối thiểu 5 câu để tạo bài kiểm tra). Hãy chọn kỹ năng khác.
                            </p>
                          ) : (
                            <div className="teacher-picker-scroll">
                              <div className="teacher-picker-items">
                                {assessmentSkillExercises.map((item) => {
                                  const checked = contentIds.includes(item.id);
                                  const limitReached = !checked && contentIds.length >= 5;
                                  return (
                                    <label
                                      key={item.id}
                                      className={`teacher-pick-item ${checked ? "is-checked" : ""} ${limitReached ? "is-disabled" : ""}`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={limitReached}
                                        onChange={() =>
                                          toggleId(contentIds, item.id, setContentIds)
                                        }
                                      />
                                      <span className="teacher-pick-copy">
                                        <strong>{item.title}</strong>
                                        <small>
                                          {item.exerciseType ? formatExerciseType(item.exerciseType) : "Bài tập"}
                                        </small>
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </fieldset>
                      )}

                      <fieldset className="teacher-picker-box">
                        <legend>
                          Người nhận ({studentIds.length}/{allStudents.length} học sinh)
                        </legend>
                        {!allStudents.length ? (
                          <p className="teacher-empty">
                            Lớp chưa có học sinh. Hãy sang tab <strong>Học sinh & Lớp</strong> để
                            thêm học sinh trước.
                          </p>
                        ) : (
                          <>
                            <div className="teacher-picker-group-head">
                              <small className="teacher-muted">
                                Chọn từng học sinh hoặc chọn nhanh cả lớp.
                              </small>
                              <button
                                type="button"
                                className="teacher-link-btn"
                                onClick={toggleAllStudents}
                              >
                                {studentIds.length === allStudents.length
                                  ? "Bỏ chọn tất cả"
                                  : "Chọn cả lớp"}
                              </button>
                            </div>
                            {errorGroups.length > 0 && (
                              <label className="teacher-picker-group-select">
                                <small className="teacher-muted">
                                  Hoặc chọn nhóm em còn câu đang sai theo bài học:
                                </small>
                                <select
                                  value=""
                                  onChange={(event) => pickErrorGroup(event.target.value)}
                                >
                                  <option value="">Chọn bài học…</option>
                                  {errorGroups.map((group) => (
                                    <option key={group.lessonId} value={group.lessonId}>
                                      {group.title} ({group.students.length} học sinh còn câu sai)
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}
                            <div className="teacher-student-grid">
                              {allStudents.map((student) => {
                                const checked = studentIds.includes(student.id);
                                return (
                                  <label
                                    key={student.id}
                                    className={`teacher-pick-item ${checked ? "is-checked" : ""}`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        toggleId(studentIds, student.id, setStudentIds)
                                      }
                                    />
                                    <span className="teacher-pick-copy">
                                      <strong>{student.fullName}</strong>
                                      <small>@{student.username}</small>
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </fieldset>

                      <div className="teacher-two-col">
                        <label>
                          Thời gian mở bài (không bắt buộc)
                          <input
                            type="datetime-local"
                            value={availableFrom}
                            onChange={(event) => setAvailableFrom(event.target.value)}
                          />
                        </label>
                        <label>
                          Hạn hoàn thành {requiresDueAt ? "(bắt buộc)" : "(không bắt buộc)"}
                          <input
                            type="datetime-local"
                            required={requiresDueAt}
                            value={dueAt}
                            onChange={(event) => setDueAt(event.target.value)}
                          />
                        </label>
                      </div>

                      <div className="teacher-submit-bar">
                        {missingHints.length > 0 ? (
                          <small className="teacher-muted">
                            Cần bổ sung: {missingHints.join(", ")}.
                          </small>
                        ) : (
                          <small className="teacher-ready-text">
                            Sẵn sàng giao bài cho {studentIds.length} học sinh.
                          </small>
                        )}
                        {editingAssignmentId !== null && (
                          <button className="button button--secondary" type="button" onClick={cancelPracticeEdit}>
                            Hủy chỉnh sửa
                          </button>
                        )}
                        <button className="button" disabled={!canSubmitAssignment} type="submit">
                          {editingAssignmentId !== null
                            ? "Lưu thay đổi"
                            : assignMode === "NEW_ASSESSMENT"
                            ? "Tạo và giao bài kiểm tra"
                            : "Giao bài ngay"}
                        </button>
                      </div>
                    </form>}
                  </section>
                )}

                {activeTab === "assigned" && (
                  <section className={`card teacher-panel${inCampus && section === "assignments" ? " tc-assignments-list" : ""}`}>
                    {inCampus && section === "assignments" ? <>
                      <div className="tc-assignment-v4-heading"><h2>Bài đã giao ({allAssignments.length})</h2><div className="tc-assignment-v4-filters" role="group" aria-label="Lọc bài đã giao">
                        {([ ["ALL", "Tất cả"], ["PRACTICE", "Luyện tập"], ["REVIEW", "Ôn tập"], ["ASSESSMENT", "Kiểm tra"], ["UNAVAILABLE", "Sắp mở / Hết hạn"] ] as const).map(([key, label]) => <button type="button" key={key} aria-pressed={campusAssignmentFilter === key} onClick={() => { setCampusAssignmentFilter(key); setAssignedShown(8); setSelectedAssignment(null); }}>{label}<span>{key === "ALL" ? allAssignments.length : key === "UNAVAILABLE" ? allAssignments.filter(unavailable).length : allAssignments.filter((item) => assignmentGroup(item) === key).length}</span></button>)}
                      </div></div>
                      {data.assignments.error ? <p role="alert">{message(data.assignments.error)}</p> : data.assignments.isLoading ? <p role="status">Đang tải bài giao…</p> : !campusTopics.length ? <p className="teacher-empty">Chưa có bài đã giao nào trong mục này.</p> : <TeacherAssignmentTopics topics={campusTopics} render={renderCampusAssignmentCard}/>}
                    </> : <>
                    <div className="teacher-panel-header">
                      <h2>Bài đã giao ({allAssignments.length})</h2>
                      <div className="teacher-filter-pills" role="group" aria-label="Lọc bài đã giao">
                        {(
                          [
                            ["ALL", "Tất cả"],
                            ["PRACTICE", "Luyện tập"],
                            ["REVIEW", "Ôn tập"],
                            ["ASSESSMENT", "Kiểm tra"],
                          ] as Array<["ALL" | "PRACTICE" | "REVIEW" | "ASSESSMENT", string]>
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            className={assignedKindFilter === key ? "is-active" : ""}
                            aria-pressed={assignedKindFilter === key}
                            onClick={() => setAssignedKindFilter(key)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <label className="tc-assignment-due-filter">Hạn hoàn thành<select aria-label="Lọc bài theo hạn hoàn thành" value={assignedDueFilter} onChange={(event) => { setAssignedDueFilter(event.target.value as typeof assignedDueFilter); if (event.target.value === "OVERDUE") setEndedOpen(true); }}>
                        <option value="ALL">Mọi hạn</option><option value="DUE_SOON">Sắp đến hạn · 3 ngày</option><option value="OVERDUE">Quá hạn</option><option value="NO_DUE">Không đặt hạn</option>
                      </select></label>
                    </div>

                    {data.assignments.error && (
                      <p role="alert">{message(data.assignments.error)}</p>
                    )}
                    {data.assignments.isLoading ? (
                      <p>Đang tải bài giao…</p>
                    ) : !filteredAssignments.length ? (
                      <p className="teacher-empty">Chưa có bài đã giao nào trong mục này.</p>
                    ) : (
                      <div className="teacher-assigned-list">
                        <div className="tc-assignment-group"><h3>Đang mở ({openAssignments.length})</h3>{openAssignments.slice(0, assignedShown).map(renderAssignmentCard)}<Paginator shown={assignedShown} total={openAssignments.length} step={8} onMore={() => setAssignedShown((count) => count + 8)} /></div>
                        {endedAssignments.length > 0 && <div className="tc-assignment-group">{assignedDueFilter === "OVERDUE" ? <h3>Quá hạn ({endedAssignments.length})</h3> : <button type="button" className="tc-ended-toggle" aria-expanded={endedOpen} onClick={() => setEndedOpen((open) => !open)}>Đã kết thúc ({endedAssignments.length}) {endedOpen ? "▴" : "▾"}</button>}{(endedOpen || assignedDueFilter === "OVERDUE") && <>{endedAssignments.slice(0, assignedShown).map(renderAssignmentCard)}<Paginator shown={assignedShown} total={endedAssignments.length} step={8} onMore={() => setAssignedShown((count) => count + 8)} /></>}</div>}
                      </div>
                    )}
                    </>}
                  </section>
                )}
              </>
            )}
          </>
        )}
        <ConfirmDialog open={studentToRemove !== null} title="Rời lớp?" confirmLabel="Rời lớp" cancelLabel="Hủy" tone="danger" busy={busy}
          onCancel={() => setStudentToRemove(null)} onConfirm={() => {
            if (!studentToRemove || classId === null) return;
            const target = studentToRemove;
            void action(async () => { await teacherApi.removeStudent(classId, target.id); setStudentToRemove(null); }, "Đã xóa học sinh khỏi lớp.");
          }}>
          {studentToRemove && <p>{studentToRemove.name} sẽ được đưa khỏi lớp. Bài tập và kết quả hiện có không bị xóa.</p>}
        </ConfirmDialog>
        <ConfirmDialog open={assignmentToClose !== null} title="Ngừng giao bài?" confirmLabel="Ngừng giao" cancelLabel="Tiếp tục giao" tone="danger" busy={busy}
          onCancel={() => setAssignmentToClose(null)} onConfirm={() => {
            const target = allAssignments.find((item) => item.id === assignmentToClose);
            if (!target) return;
            void action(async () => { await teacherApi.closeAssignment(target.id); setAssignmentToClose(null); }, "Đã ngừng giao bài. Lịch sử làm bài được giữ nguyên.");
          }}>
          <p>{allAssignments.find((item) => item.id === assignmentToClose)?.title ?? "Bài tập này"}. Lịch sử làm bài và kết quả hiện có sẽ được giữ nguyên.</p>
        </ConfirmDialog>
        <ConfirmDialog open={similarAssignment !== null} title="Có bài giao tương tự" confirmLabel="Vẫn giao bài" cancelLabel="Quay lại chỉnh sửa" busy={busy}
          onCancel={() => setSimilarAssignment(null)} onConfirm={() => {
            const pending = similarAssignment;
            if (!pending) return;
            setSimilarAssignment(null);
            void action(async () => { await pending.retry(); clearAssignmentForm(); }, "Đã giao bài thành công.");
          }}>
          {similarAssignment && <pre className="tc-similar-warning">{similarAssignmentDetail(similarAssignment.message)}</pre>}
        </ConfirmDialog>
      </div>
    </Frame>
  );
}
