import { Fragment, useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Plus,
  Search,
  Shapes,
  Ruler,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../../app/auth";
import { Link } from "react-router-dom";
import { TeacherLayout } from "../../../components/layout/Layouts";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { CampusHeading } from "../campus/CampusHeading";
import { campusScene } from "../campus/campusScene.js";
import { Sticker } from "../campus/Sticker";
import { CatBuddy } from "../campus/CatBuddy";
import { teacherApi } from "../api/teacherApi";
import { confirmSimilarAssignment } from "./confirmSimilarAssignment";
import { useTeacherData } from "../hooks/useTeacher";
import type { TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";
import "./teacherCore.css";
import "./teacherClasses.css";
import "./teacherStudents.css";
import "./teacherLibrary.css";
import "./teacherAssignments.css";

const CLASS_SCENE = campusScene();

function studentInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts.length > 1 ? parts[parts.length - 2][0] : "") + (parts[parts.length - 1]?.[0] ?? "?")).toUpperCase();
}

function curriculumTopicTheme(subjectName: string, topicName: string) {
  const topic = `${subjectName} ${topicName}`.toLocaleLowerCase();
  if (/hinh|hình|shape|khối|khong gian/.test(topic)) return "shapes";
  if (/do luong|đo lường|measure|dai|dài|thoi gian|thời gian/.test(topic)) return "measure";
  if (/so|số|dem|đếm|count|phep|phép|toan|toán|number/.test(topic)) return "numbers";
  return "general";
}

function curriculumTopicIcon(subjectName: string, topicName: string) {
  const theme = curriculumTopicTheme(subjectName, topicName);
  if (theme === "shapes") return <Shapes aria-hidden="true" size={20} />;
  if (theme === "measure") return <Ruler aria-hidden="true" size={20} />;
  if (theme === "numbers") return <Calculator aria-hidden="true" size={20} />;
  return <BookOpen aria-hidden="true" size={20} />;
}

function contentKindIcon(kind: TeacherContent["kind"]) {
  if (kind === "LESSON") return <BookOpen aria-hidden="true" size={15} />;
  if (kind === "MATERIAL") return <FileText aria-hidden="true" size={15} />;
  if (kind === "EXERCISE") return <ClipboardList aria-hidden="true" size={15} />;
  return <ClipboardCheck aria-hidden="true" size={15} />;
}

type WorkspaceTab = "students" | "curriculum" | "assign" | "assigned";
/** Which part of this page a campus route shows. Without it the page keeps its original tabbed layout. */
export type CoreSection = "classes" | "students" | "library" | "assignments";
const SECTION_TAB: Record<CoreSection, WorkspaceTab> = {
  classes: "students", students: "students", library: "curriculum", assignments: "assigned",
};
type AssignMode = "PRACTICE" | "EXISTING_ASSESSMENT" | "NEW_ASSESSMENT";
type ContentFilter = "ALL" | "LESSON" | "MATERIAL" | "EXERCISE" | "ASSESSMENT";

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

const CONTENT_KIND_LABELS: Record<TeacherContent["kind"], string> = {
  LESSON: "Bài học",
  MATERIAL: "Học liệu",
  EXERCISE: "Bài tập",
  ASSESSMENT: "Đánh giá",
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

function formatDateTime(value: string | null) {
  if (!value) return "Không giới hạn";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

function AssignmentStatus({ id }: { id: number }) {
  const status = useQuery({
    queryKey: ["teacher", "assignment", id, "status"],
    queryFn: () => teacherApi.assignmentStatus(id),
  });
  if (status.isLoading) return <small className="teacher-muted">Đang tải tiến độ…</small>;
  if (status.error) return <small role="alert">{message(status.error)}</small>;
  if (!status.data?.length) return <small className="teacher-muted">Chưa có học sinh nhận bài.</small>;
  return (
    <div className="teacher-status-chips">
      {status.data.map((student) => (
        <span
          key={student.studentId}
          className={`teacher-status-chip teacher-status-chip--${student.status.toLowerCase()}`}
        >
          <strong>{student.fullName}</strong>
          <span>
            {STATUS_LABELS[student.status] ?? student.status} · {student.correctCount}/
            {student.attemptCount} đúng
          </span>
        </span>
      ))}
    </div>
  );
}

function safePreviewUrl(url: string | null): string | null {
  if (!url) return null;
  const value = url.trim();
  if (/^https?:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value)) return value;
  return null;
}

function MaterialPreviewDetails({ classId, materialId }: { classId: number; materialId: number }) {
  const [open, setOpen] = useState(false);
  const preview = useQuery({
    queryKey: ["teacher", classId, "material-preview", materialId],
    queryFn: () => teacherApi.materialPreview(classId, materialId),
    enabled: open,
  });
  return <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Xem trước học liệu</summary>
    {open && (preview.isLoading ? <p>Đang tải bản xem trước…</p>
      : preview.error ? <p role="alert">{message(preview.error)} <button type="button" onClick={() => void preview.refetch()}>Thử lại</button></p>
      : preview.data ? <div className="teacher-material-preview">
        <p>{preview.data.description || preview.data.title}</p>
        {!preview.data.components.length && <p>Học liệu chưa có thành phần để xem trước.</p>}
        {preview.data.components.map((component) => {
          const url = safePreviewUrl(component.storageUrl);
          return <div key={component.orderIndex} className="teacher-material-component">
            <strong>{component.componentType}</strong>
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
            {(component.componentType === "INTERACTIVE" || component.componentType === "EMBED") && (url
              ? <a href={url} target="_blank" rel="noopener noreferrer">Mở nội dung tương tác</a>
              : <p role="alert">Đường dẫn nội dung tương tác không hợp lệ.</p>)}
            {component.transcript && <p>Bản chép lời: {component.transcript}</p>}
          </div>;
        })}
      </div> : null)}
  </details>;
}

const CORE_HEADINGS: Record<CoreSection, { title: string; sticker: string; text: string }> = {
  classes: { title: "Lớp của tôi", sticker: "school", text: "Tạo lớp, chọn lớp đang làm việc và cập nhật thông tin lớp." },
  students: { title: "Danh sách lớp", sticker: "kids", text: "Thêm học sinh bằng tên đăng nhập hoặc cho học sinh rời lớp." },
  library: { title: "Chương trình và học liệu", sticker: "box", text: "Tra cứu chủ đề, bài học, kỹ năng và học liệu của lớp đang chọn." },
  assignments: { title: "Quản lý bài tập", sticker: "tasks", text: "Giao bài luyện tập hoặc đánh giá và theo dõi tình trạng làm bài." },
};

function CorePageHeading({ section, pendingApproval, showCreateClass, onToggleCreate, composing, onToggleCompose }: {
  section: CoreSection; pendingApproval: boolean; showCreateClass: boolean; onToggleCreate: () => void;
  composing: boolean; onToggleCompose: () => void;
}) {
  const heading = CORE_HEADINGS[section];
  if (section === "classes") {
    return <section className="hero tc-classes-hero" aria-labelledby="tc-classes-title">
      <div dangerouslySetInnerHTML={{ __html: CLASS_SCENE }} style={{ display: "contents" }} />
      <CatBuddy lines={["Bấm 'Thêm học sinh' rồi gõ tên đăng nhập của bé là xong."]} />
      <div className="tc-classes-hero-copy">
        <span className="tc-classes-eyebrow">KHÔNG GIAN GIÁO VIÊN</span>
        <h2 id="tc-classes-title">Lớp của tôi</h2>
        <p>{heading.text}</p>
        {!pendingApproval && <button type="button" className="btn yellow" onClick={onToggleCreate}>
          <Plus aria-hidden="true" size={19} />{showCreateClass ? "Đóng tạo lớp" : "Tạo lớp"}
        </button>}
      </div>
    </section>;
  }
  if (section === "students") {
    return <section className="hero tc-students-hero" aria-labelledby="tc-students-title">
      <div dangerouslySetInnerHTML={{ __html: CLASS_SCENE }} style={{ display: "contents" }} />
      <CatBuddy lines={["Mình cùng xem bạn nào cần giúp hôm nay nhé!"]} />
      <div className="tc-students-hero-copy">
        <span className="tc-students-eyebrow">DANH SÁCH LỚP</span>
        <h2 id="tc-students-title">Học sinh của tôi</h2>
        <p>{heading.text}</p>
      </div>
    </section>;
  }
  if (section === "library") {
    return <section className="hero tc-library-hero" aria-labelledby="tc-library-title">
      <div dangerouslySetInnerHTML={{ __html: CLASS_SCENE }} style={{ display: "contents" }} />
      <CatBuddy lines={["Bấm một chủ đề, rồi chọn bài học để xem nội dung nhé!"]} />
      <div className="tc-library-hero-copy">
        <span className="tc-library-eyebrow">CHƯƠNG TRÌNH HỌC</span>
        <h2 id="tc-library-title">Kho học liệu</h2>
        <p>{heading.text}</p>
      </div>
    </section>;
  }
  if (section === "assignments") {
    return <section className="hero tc-assignments-hero" aria-labelledby="tc-assignments-title">
      <div dangerouslySetInnerHTML={{ __html: CLASS_SCENE }} style={{ display: "contents" }} />
      <CatBuddy lines={["Muốn giao nhanh? Vào Kho học liệu, chọn bài rồi bấm 'Giao bài này'."]} />
      <div className="tc-assignments-hero-copy">
        <span className="tc-assignments-eyebrow">GIAO VÀ THEO DÕI BÀI</span>
        <h2 id="tc-assignments-title">{composing ? "Giao bài mới" : heading.title}</h2>
        <p>{heading.text}</p>
        {!pendingApproval && <button type="button" className="btn yellow" onClick={onToggleCompose}>
          {composing ? <ClipboardList aria-hidden="true" size={19} /> : <Plus aria-hidden="true" size={19} />}
          {composing ? "Xem bài đã giao" : "Giao bài"}
        </button>}
      </div>
    </section>;
  }
  return <CampusHeading title={composing && section === "assignments" ? "Giao bài mới" : heading.title}
    sticker={heading.sticker} text={heading.text} />;
}

export function TeacherCorePage({ section }: { section?: CoreSection } = {}) {
  const campus = useTeacherCampus();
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
  const [editName, setEditName] = useState("");
  const [editYear, setEditYear] = useState("");

  // UC-11 filter state
  const [curriculumSearch, setCurriculumSearch] = useState("");
  const [contentKindFilter, setContentKindFilter] = useState<ContentFilter>("ALL");
  const [contentTopicFilter, setContentTopicFilter] = useState("ALL");
  const [collapsedTopics, setCollapsedTopics] = useState<Set<string>>(() => new Set());

  // UC-12 & UC-13 composer state
  const [assignMode, setAssignMode] = useState<AssignMode>("PRACTICE");
  const [editingAssignmentId, setEditingAssignmentId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [contentIds, setContentIds] = useState<number[]>([]);
  const [studentIds, setStudentIds] = useState<number[]>([]);
  const [availableFrom, setAvailableFrom] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [practiceTopicFilter, setPracticeTopicFilter] = useState("ALL");
  const [practiceSkillFilter, setPracticeSkillFilter] = useState("ALL");
  const [practiceSearch, setPracticeSearch] = useState("");
  const [assessmentSkillCode, setAssessmentSkillCode] = useState("");

  // Assigned list filter
  const [assignedKindFilter, setAssignedKindFilter] = useState<"ALL" | "PRACTICE" | "ASSESSMENT">("ALL");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const data = useTeacherData(classId, !pendingApproval);
  const Frame = inCampus ? Fragment : TeacherLayout;
  const selectedClass = data.classes.data?.find((item) => item.id === classId);
  const allContent = useMemo(() => data.content.data ?? [], [data.content.data]);
  const allCurriculum = useMemo(() => data.curriculum.data ?? [], [data.curriculum.data]);
  const allStudents = useMemo(() => data.students.data ?? [], [data.students.data]);
  const allAssignments = useMemo(() => data.assignments.data ?? [], [data.assignments.data]);
  // UC-12 recipients by group: groups are the UC-17 difficulty groups of this class (read-only).
  const difficultyGroups = useQuery({
    queryKey: ["teacher", "difficulty-groups", classId],
    queryFn: () => teacherApi.difficultyGroups(classId ?? 0),
    enabled: !pendingApproval && classId !== null,
  });

  useEffect(() => {
    if (classId === null && data.classes.data?.length) {
      setClassId(data.classes.data[0].id);
    }
  }, [classId, data.classes.data, setClassId]);

  useEffect(() => {
    setEditName(selectedClass?.name ?? "");
    setEditYear(selectedClass?.schoolYear ?? "");
    setContentIds([]);
    setStudentIds([]);
    setAssessmentSkillCode("");
  }, [selectedClass?.id, selectedClass?.name, selectedClass?.schoolYear]);

  // Derived curriculum hierarchy for UC-11
  const curriculumTopics = useMemo(() => {
    const keyword = curriculumSearch.trim().toLowerCase();
    const groups = new Map<
      string,
      { subjectName: string; topicName: string; lessons: TeacherCurriculumLesson[] }
    >();
    for (const lesson of allCurriculum) {
      if (
        keyword &&
        !`${lesson.title} ${lesson.code} ${lesson.topicName} ${lesson.subjectName}`
          .toLowerCase()
          .includes(keyword)
      ) {
        continue;
      }
      const key = `${lesson.subjectName}::${lesson.topicName}`;
      const existing = groups.get(key);
      if (existing) existing.lessons.push(lesson);
      else {
        groups.set(key, {
          subjectName: lesson.subjectName,
          topicName: lesson.topicName,
          lessons: [lesson],
        });
      }
    }
    return [...groups.values()];
  }, [allCurriculum, curriculumSearch]);

  const lessonCountsByCode = useMemo(() => {
    const map = new Map<string, { materials: number; exercises: number; skillCode?: string }>();
    for (const item of allContent) {
      if (!item.lessonCode) continue;
      const entry = map.get(item.lessonCode) ?? { materials: 0, exercises: 0 };
      if (item.kind === "MATERIAL") entry.materials += 1;
      if (item.kind === "EXERCISE") entry.exercises += 1;
      if (item.skillCode && !entry.skillCode) entry.skillCode = item.skillCode;
      map.set(item.lessonCode, entry);
    }
    return map;
  }, [allContent]);

  const contentTopics = useMemo(() => {
    const topics = new Set<string>();
    for (const item of allContent) {
      if (item.topicName) topics.add(item.topicName);
    }
    return [...topics];
  }, [allContent]);

  const filteredContentGroups = useMemo(() => {
    const keyword = curriculumSearch.trim().toLowerCase();
    const groups = new Map<string, TeacherContent[]>();
    for (const item of allContent) {
      if (contentKindFilter !== "ALL" && item.kind !== contentKindFilter) continue;
      if (contentTopicFilter !== "ALL" && (item.topicName ?? "Khác") !== contentTopicFilter) continue;
      if (
        keyword &&
        !`${item.title} ${item.code} ${item.skillCode ?? ""} ${item.lessonTitle ?? ""} ${item.topicName ?? ""}`
          .toLowerCase()
          .includes(keyword)
      ) {
        continue;
      }
      const groupName = item.topicName
        ? `${item.topicName}${item.lessonTitle ? ` · ${item.lessonTitle}` : ""}`
        : item.skillCode
          ? item.skillName ?? "Kỹ năng khác"
          : CONTENT_KIND_LABELS[item.kind];
      const list = groups.get(groupName) ?? [];
      list.push(item);
      groups.set(groupName, list);
    }
    return [...groups.entries()];
  }, [allContent, contentKindFilter, contentTopicFilter, curriculumSearch]);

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
    const byId = new Map(allContent.map((item) => [item.id, item]));
    return contentIds
      .map((id) => byId.get(id))
      .filter((item): item is TeacherContent => Boolean(item));
  }, [allContent, contentIds]);

  const filteredAssignments = useMemo(
    () =>
      allAssignments.filter(
        (item) => assignedKindFilter === "ALL" || item.kind === assignedKindFilter,
      ),
    [allAssignments, assignedKindFilter],
  );

  async function action(work: () => Promise<unknown>, successText = "Đã lưu thành công.") {
    setNotice("");
    setNoticeIsError(false);
    setBusy(true);
    try {
      await work();
      await cache.invalidateQueries({ queryKey: ["teacher"] });
      setNotice(successText);
    } catch (error) {
      setNoticeIsError(true);
      setNotice(message(error));
    } finally {
      setBusy(false);
    }
  }

  function toggleId(ids: number[], value: number, update: (next: number[]) => void) {
    update(ids.includes(value) ? ids.filter((id) => id !== value) : [...ids, value]);
  }

  function toggleTopicCollapse(key: string) {
    setCollapsedTopics((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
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

  function pickDifficultyGroup(key: string) {
    const group = difficultyGroups.data?.find(
      (item) => `${item.lessonId}:${item.errorCode}` === key,
    );
    if (!group) return;
    const enrolled = new Set(allStudents.map((student) => student.id));
    setStudentIds(group.students.map((student) => student.studentId).filter((id) => enrolled.has(id)));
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
        gradeId,
        schoolYear: year || undefined,
      });
      setClassId(created.id);
      setName("");
      setYear("");
      setShowCreateClass(false);
      setActiveTab("students");
    }, "Đã tạo lớp học mới.");
  }

  async function enroll(event: FormEvent) {
    event.preventDefault();
    if (classId === null) return;
    await action(async () => {
      await teacherApi.enroll(classId, username);
      setUsername("");
    }, "Đã thêm học sinh vào lớp.");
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
      setTitle("");
      setDescription("");
      setContentIds([]);
      setStudentIds([]);
      setAvailableFrom("");
      setDueAt("");
      setEditingAssignmentId(null);
      setActiveTab("assigned");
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

  async function closePractice(item: (typeof allAssignments)[number]) {
    if (!window.confirm("Ngừng giao bài này? Lịch sử làm bài và kết quả hiện có sẽ được giữ nguyên."))
      return;
    await action(() => teacherApi.closeAssignment(item.id),
      "Đã ngừng giao bài. Lịch sử làm bài được giữ nguyên.");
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
          ? "chọn 1 bài đánh giá"
          : "chọn ít nhất 1 bài tập",
    );
  }
  if (!studentIds.length) missingHints.push("chọn ít nhất 1 học sinh");
  if (requiresDueAt && !dueAt) missingHints.push("chọn hạn hoàn thành");

  const canSubmitAssignment = !busy && missingHints.length === 0;
  const shouldShowCreateForm =
    showCreateClass || (!data.classes.isLoading && !data.classes.data?.length);

  return (
    <Frame>
      <div className={`teacher-core${inCampus && section === "classes" ? " tc-classes" : ""}${inCampus && section === "students" ? " tc-students" : ""}${inCampus && section === "library" ? " tc-library" : ""}${inCampus && section === "assignments" ? " tc-assignments" : ""}`}>
        {inCampus && section && (
          <CorePageHeading section={section} pendingApproval={pendingApproval}
            showCreateClass={showCreateClass} onToggleCreate={() => setShowCreateClass((open) => !open)}
            composing={activeTab === "assign"} onToggleCompose={() => setActiveTab((tab) => (tab === "assign" ? "assigned" : "assign"))} />
        )}
        {!inCampus && <section className="hero teacher-hero">
          <div>
            <h1>Lớp học của tôi</h1>
            <p>Quản lý lớp, tra cứu chương trình theo chủ đề và giao bài luyện tập / đánh giá.</p>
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
                  <label>
                    Khối lớp
                    <select
                      required
                      value={gradeId}
                      onChange={(event) => setGradeId(Number(event.target.value))}
                    >
                      <option value={0}>Chọn khối lớp</option>
                      {data.grades.data?.map((grade) => (
                        <option key={grade.id} value={grade.id}>
                          {grade.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Năm học (không bắt buộc)
                    <input
                      placeholder="2026-2027"
                      pattern="[0-9]{4}-[0-9]{4}"
                      value={year}
                      onChange={(event) => setYear(event.target.value)}
                    />
                  </label>
                  <button className="button" disabled={busy || gradeId === 0} type="submit">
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
                      }}
                    >
                      {inCampus && section === "classes" && <span className="tc-class-icon"><Sticker name="school" /></span>}
                      <strong>{item.name}</strong>
                      <span>
                        {item.studentCount} học sinh · {item.schoolYear ?? "Chưa đặt năm học"}
                      </span>
                      <small>Mã lớp: {item.classCode}</small>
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
                      <h2>{inCampus && section === "classes" && <Sticker name="tasks" />}Thông tin lớp · {selectedClass.classCode}</h2>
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
                      <div className="teacher-panel-header">
                        <div>
                          <h2>{inCampus && section === "students" && <Sticker name="kids" />}{inCampus && section === "students" ? "Danh sách học sinh" : `${selectedClass.name} · Danh sách học sinh (${allStudents.length})`}</h2>
                          {inCampus && section === "students" && <p className="teacher-muted">{selectedClass.name} · Mã lớp {selectedClass.classCode}</p>}
                        </div>
                        {inCampus && section === "students" && <span className="tc-students-count">{allStudents.length} học sinh</span>}
                      </div>
                      <form className={`teacher-inline${inCampus && section === "students" ? " tc-students-enroll" : ""}`} onSubmit={enroll}>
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
                      </form>
                      <small className="teacher-muted">
                        Chỉ cần tài khoản học sinh đã kích hoạt & xác thực email (không bắt buộc
                        gán sẵn khối lớp).
                      </small>
                      {data.students.error && (
                        <p role="alert">{message(data.students.error)}</p>
                      )}
                      {data.students.isLoading ? (
                        <p>Đang tải học sinh…</p>
                      ) : !allStudents.length ? (
                        <p className="teacher-empty">Lớp chưa có học sinh nào.</p>
                      ) : (
                        <ul className="teacher-list tc-students-list">
                          {allStudents.map((student) => (
                            <li key={student.id}>
                              <span className="tc-students-person">
                                {inCampus && section === "students" && <span className="tc-students-avatar" aria-hidden="true">{studentInitials(student.fullName)}</span>}
                                <span className="tc-students-person-copy"><strong>{student.fullName}</strong><small>@{student.username}</small></span>
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (window.confirm(`Xóa ${student.fullName} khỏi lớp?`)) {
                                    void action(
                                      () => teacherApi.removeStudent(selectedClass.id, student.id),
                                      "Đã xóa học sinh khỏi lớp.",
                                    );
                                  }
                                }}
                              >
                                Rời lớp
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>}
                  </div>
                )}

                {activeTab === "curriculum" && (
                  <div className="teacher-tab-stack">
                    <section className={`card teacher-panel${inCampus && section === "library" ? " tc-library-curriculum" : ""}`}>
                      <div className="teacher-panel-header">
                        <div>
                          <h2>{inCampus && section === "library" && <Sticker name="school" />}Chương trình theo chủ đề</h2>
                          <p className="teacher-muted">
                            Nhấn vào từng chủ đề để mở rộng hoặc thu gọn danh sách bài học.
                          </p>
                        </div>
                        <label className="teacher-search-box">
                          <Search aria-hidden="true" size={16} />
                          <input
                            type="search"
                            aria-label="Tìm chủ đề, bài học, mã kỹ năng"
                            placeholder="Tìm chủ đề, bài học, mã kỹ năng…"
                            value={curriculumSearch}
                            onChange={(event) => setCurriculumSearch(event.target.value)}
                          />
                        </label>
                      </div>

                      {data.curriculum.error && (
                        <p role="alert">{message(data.curriculum.error)}</p>
                      )}
                      {data.curriculum.isLoading ? (
                        <p>Đang tải chương trình…</p>
                      ) : !curriculumTopics.length ? (
                        <p className="teacher-empty">
                          Không tìm thấy bài học phù hợp cho khối lớp này.
                        </p>
                      ) : (
                        <div className="teacher-accordion-list">
                          {curriculumTopics.map((group) => {
                            const key = `${group.subjectName}::${group.topicName}`;
                            const isOpen = !collapsedTopics.has(key);
                            return (
                              <section className="teacher-accordion" key={key}>
                                <button
                                  type="button"
                                  className="teacher-accordion-trigger"
                                  aria-expanded={isOpen}
                                  onClick={() => toggleTopicCollapse(key)}
                                >
                                  <span className="teacher-accordion-title">
                                    {isOpen ? (
                                      <ChevronDown aria-hidden="true" size={18} />
                                    ) : (
                                      <ChevronRight aria-hidden="true" size={18} />
                                    )}
                                    <span>
                                      <strong>{group.topicName}</strong>
                                      <small>{group.subjectName}</small>
                                    </span>
                                  </span>
                                  <span className="teacher-count-pill">
                                    {group.lessons.length} bài học
                                  </span>
                                </button>
                                {isOpen && (
                                  <div className="teacher-lesson-grid">
                                    {group.lessons.map((lesson) => {
                                      const stats = lessonCountsByCode.get(lesson.code);
                                      const theme = curriculumTopicTheme(group.subjectName, group.topicName);
                                      return (
                                        <article key={lesson.id} className={`teacher-lesson-card teacher-lesson-card--${theme}`}>
                                          <div className="teacher-lesson-card-head">
                                            <span className="teacher-lesson-icon">{curriculumTopicIcon(group.subjectName, group.topicName)}</span>
                                            <strong>{lesson.title}</strong>
                                          </div>
                                          <div className="teacher-lesson-meta">
                                            <span className="teacher-lesson-chip teacher-lesson-chip--materials">
                                              <FileText aria-hidden="true" size={14} />{stats?.materials ?? 0} học liệu
                                            </span>
                                            <span className="teacher-lesson-chip teacher-lesson-chip--exercises">
                                              <ClipboardList aria-hidden="true" size={14} />{stats?.exercises ?? 0} bài tập
                                            </span>
                                          </div>
                                        </article>
                                      );
                                    })}
                                  </div>
                                )}
                              </section>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    <section className={`card teacher-panel${inCampus && section === "library" ? " tc-library-content" : ""}`}>
                      <div className="teacher-panel-header">
                        <h2>{inCampus && section === "library" && <Sticker name="box" />}Kho học liệu & nội dung đã duyệt ({allContent.length})</h2>
                      </div>

                      <div className="teacher-filter-row">
                        <div className="teacher-filter-pills" role="group" aria-label="Lọc theo loại nội dung">
                          {(
                            [
                              ["ALL", "Tất cả"],
                              ["LESSON", "Bài học"],
                              ["MATERIAL", "Học liệu"],
                              ["EXERCISE", "Bài tập"],
                              ["ASSESSMENT", "Đánh giá"],
                            ] as Array<[ContentFilter, string]>
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              className={contentKindFilter === key ? "is-active" : ""}
                              aria-pressed={contentKindFilter === key}
                              onClick={() => setContentKindFilter(key)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <select
                          className="teacher-compact-select"
                          aria-label="Lọc theo chủ đề"
                          value={contentTopicFilter}
                          onChange={(event) => setContentTopicFilter(event.target.value)}
                        >
                          <option value="ALL">Tất cả chủ đề</option>
                          {contentTopics.map((topic) => (
                            <option key={topic} value={topic}>
                              {topic}
                            </option>
                          ))}
                        </select>
                      </div>

                      {data.content.error && <p role="alert">{message(data.content.error)}</p>}
                      {data.content.isLoading ? (
                        <p>Đang tải học liệu…</p>
                      ) : !filteredContentGroups.length ? (
                        <p className="teacher-empty">Không có nội dung phù hợp với bộ lọc.</p>
                      ) : (
                        <div className="teacher-content-groups">
                          {filteredContentGroups.map(([groupTitle, items]) => (
                            <details key={groupTitle} className="teacher-content-group" open={filteredContentGroups.length <= 4}>
                              <summary>
                                <strong>{groupTitle}</strong>
                                <span className="teacher-count-pill">{items.length} mục</span>
                              </summary>
                              <ul className="teacher-content-items">
                                {items.map((item) => (
                                  <li key={`${item.kind}-${item.id}`}>
                                    <div>
                                      <span className={`teacher-content-kind-icon teacher-content-kind-icon--${item.kind.toLowerCase()}`}>
                                        {contentKindIcon(item.kind)}
                                      </span>
                                      <span className={`teacher-kind-badge teacher-kind-badge--${item.kind.toLowerCase()}`}>
                                        {CONTENT_KIND_LABELS[item.kind]}
                                      </span>
                                      <strong>{item.title}</strong>
                                    </div>
                                    <div className="teacher-item-tags">
                                      {item.skillName && (
                                        <span className="teacher-code-pill">{item.skillName}</span>
                                      )}
                                      {item.exerciseType && (
                                        <span className="teacher-type-pill">
                                          {formatExerciseType(item.exerciseType)}
                                        </span>
                                      )}
                                      {item.kind === "ASSESSMENT" && formatActiveSet(item) && (
                                        <span className="teacher-type-pill">
                                          {formatActiveSet(item)}
                                        </span>
                                      )}
                                    </div>
                                    {item.kind === "MATERIAL" && classId !== null &&
                                      <MaterialPreviewDetails classId={classId} materialId={item.id} />}
                                    {(item.kind === "EXERCISE" || item.kind === "ASSESSMENT") &&
                                      <details>
                                        <summary>Xem chi tiết</summary>
                                        <p>{item.title} · {item.skillName || "Chưa phân loại kỹ năng"}</p>
                                        <p>{item.lessonTitle || "Chưa gắn bài học"}
                                          {item.exerciseType ? ` · ${formatExerciseType(item.exerciseType)}` : ""}
                                          {item.kind === "ASSESSMENT" && formatActiveSet(item)
                                            ? ` · ${formatActiveSet(item)}` : ""}</p>
                                      </details>}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {activeTab === "assign" && (
                  <section className={`card teacher-panel${inCampus && section === "assignments" ? " tc-assignments-compose" : ""}`}>
                    <h2>{editingAssignmentId === null ? "Tạo và giao bài" : "Chỉnh sửa bài luyện tập"} cho {selectedClass.name}</h2>

                    {editingAssignmentId !== null && (
                      <p className="teacher-muted" role="status">
                        Câu hỏi, người nhận và thời gian chỉ có thể thay đổi trước lượt làm đầu tiên. Sau đó hệ thống giữ nguyên nội dung để bảo toàn lịch sử.
                      </p>
                    )}
                    {editingAssignmentId === null && <div className="teacher-mode-grid" role="radiogroup" aria-label="Chọn hình thức giao bài">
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
                        <strong>Giao bài đánh giá có sẵn</strong>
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
                        <strong>Tạo bài đánh giá 5 câu</strong>
                        <small>Chọn 1 kỹ năng rồi chọn đúng 5 câu hỏi đã duyệt</small>
                      </button>
                    </div>}

                    <form onSubmit={assign} className="teacher-form">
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
                          <legend>Chọn 1 bài đánh giá đã xuất bản</legend>
                          {!publishedAssessments.length ? (
                            <p className="teacher-empty">
                              Chưa có bài đánh giá xuất bản cho khối lớp này. Bạn có thể chuyển sang
                              chế độ <strong>Tạo bài đánh giá 5 câu</strong>.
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
                                        {item.skillName ?? "Bài đánh giá"}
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
                          <legend>Tạo bài đánh giá mới từ 5 câu hỏi cùng 1 kỹ năng</legend>
                          <div className="teacher-assessment-builder-head">
                            <label>
                              Bước 1 · Chọn kỹ năng của bài đánh giá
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
                                Chuyển sang Giao bài đánh giá có sẵn
                              </button>
                            </div>
                          ) : assessmentSkillExercises.length < 5 ? (
                            <p role="alert" className="teacher-empty">
                              Kỹ năng này mới có {assessmentSkillExercises.length} câu hỏi đã duyệt
                              (cần tối thiểu 5 câu để tạo bài đánh giá). Hãy chọn kỹ năng khác.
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
                            {difficultyGroups.data && difficultyGroups.data.length > 0 && (
                              <label className="teacher-picker-group-select">
                                <small className="teacher-muted">
                                  Hoặc chọn theo nhóm khó khăn được phát hiện từ bài làm:
                                </small>
                                <select
                                  value=""
                                  onChange={(event) => pickDifficultyGroup(event.target.value)}
                                >
                                  <option value="">Chọn nhóm khó khăn…</option>
                                  {difficultyGroups.data.map((group) => (
                                    <option
                                      key={`${group.lessonId}:${group.errorCode}`}
                                      value={`${group.lessonId}:${group.errorCode}`}
                                    >
                                      {group.lessonTitle} · {group.errorName} ({group.students.length} học sinh
                                      {group.patternStatus === "STABLE_PATTERN" ? ", lặp lại ổn định" : ", khó khăn tiềm ẩn"})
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
                            ? "Tạo và giao bài đánh giá"
                            : "Giao bài ngay"}
                        </button>
                      </div>
                    </form>
                  </section>
                )}

                {activeTab === "assigned" && (
                  <section className={`card teacher-panel${inCampus && section === "assignments" ? " tc-assignments-list" : ""}`}>
                    <div className="teacher-panel-header">
                      <h2>Bài đã giao ({allAssignments.length})</h2>
                      <div className="teacher-filter-pills" role="group" aria-label="Lọc bài đã giao">
                        {(
                          [
                            ["ALL", "Tất cả"],
                            ["PRACTICE", "Luyện tập"],
                            ["ASSESSMENT", "Đánh giá"],
                          ] as Array<["ALL" | "PRACTICE" | "ASSESSMENT", string]>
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
                        {filteredAssignments.map((item) => (
                          <article key={item.id} className="teacher-assigned-card">
                            <div className="teacher-assigned-head">
                              <div>
                                <span
                                  className={`teacher-kind-badge teacher-kind-badge--${item.kind === "PRACTICE" ? "exercise" : "assessment"}`}
                                >
                                  {item.kind === "PRACTICE" ? "Luyện tập" : "Đánh giá"}
                                </span>
                                <strong>{item.title}</strong>
                              </div>
                              <small className="teacher-muted">
                                {item.studentIds.length} học sinh · Hạn:{" "}
                                {formatDateTime(item.dueAt)}
                              </small>
                            </div>
                            {item.description && (
                              <p className="teacher-assigned-desc">{item.description}</p>
                            )}
                            <AssignmentStatus id={item.id} />
                            {item.kind === "PRACTICE" && item.status === "PUBLISHED" && (
                              <div className="teacher-assigned-actions">
                                <button className="button button--secondary" type="button"
                                  onClick={() => beginPracticeEdit(item)}>
                                  Sửa bài
                                </button>
                                <button className="button button--secondary" type="button"
                                  onClick={() => void closePractice(item)}>
                                  Ngừng giao
                                </button>
                              </div>
                            )}
                            {item.status === "CLOSED" && <small className="teacher-muted">Đã ngừng giao</small>}
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
