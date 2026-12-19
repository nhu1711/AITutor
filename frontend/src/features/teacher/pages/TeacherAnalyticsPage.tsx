import { Fragment, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, Search } from "lucide-react";
import { useAuth } from "../../../app/auth";
import { TeacherLayout } from "../../../components/layout/Layouts";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { campusScene } from "../campus/campusScene.js";
import { Sticker } from "../campus/Sticker";
import { CatBuddy } from "../campus/CatBuddy";
import { formatMasteryLabel } from "../../learning/domain/mastery";
import { teacherApi } from "../api/teacherApi";
import { confirmSimilarAssignment } from "./confirmSimilarAssignment";
import type {
  TeacherEvidenceGroup,
  TeacherEvidenceOccurrence,
  TeacherDifficultyGroup,
  TeacherLearningSnapshot,
  TeacherProgressFilters,
  TeacherRecommendation,
  TeacherStudentProgress,
} from "../../../types/teacher";
import "./teacherAnalytics.css";
import "./teacherReports.css";
import "./teacherErrors.css";
import "./teacherRecommendations.css";

const ANALYTICS_SCENE = campusScene();

const CONTEXT_LABELS: Record<string, string> = {
  PRACTICE: "Luyện tập",
  ASSESSMENT: "Đánh giá",
};

const RECOMMENDATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ duyệt",
  ACCEPTED: "Đã giao",
  MODIFIED: "Đã giao",
  REJECTED: "Từ chối",
};

type RecommendationFilter = "ALL" | "PENDING" | "DELIVERED" | "REJECTED";

const RECOMMENDATION_FILTER_LABELS: Record<RecommendationFilter, string> = {
  ALL: "Tất cả",
  PENDING: "Chờ duyệt",
  DELIVERED: "Đã giao",
  REJECTED: "Từ chối",
};

const difficultyStatusLabel = (status: TeacherDifficultyGroup["patternStatus"]) =>
  status === "STABLE_PATTERN" ? "Error Pattern ổn định (ít nhất 2 lượt làm)" : "Khó khăn tiềm năng (chưa đủ bằng chứng)";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Không thể tải dữ liệu.";

const when = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Chưa có";

const elapsedLabel = (value: number | null) => {
  if (value === null) return "Thời gian chưa ghi nhận";
  const seconds = Math.floor(value / 1000);
  if (seconds < 60) return `${seconds} giây`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds ? `${minutes} phút ${remainingSeconds} giây` : `${minutes} phút`;
};

function localDateBoundary(value: string, addDays = 0) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + addDays).toISOString();
}

function formatMastery(level: string) {
  if (
    level === "NOT_STARTED" ||
    level === "DEVELOPING" ||
    level === "NEARLY_MASTERED" ||
    level === "MASTERED"
  ) {
    return formatMasteryLabel(level);
  }
  return level;
}

function formatExplanation(text: string) {
  return text
    .replaceAll("Assessment", "bài đánh giá")
    .replaceAll("Mastery chưa đạt mức MASTERED", "mức thành thạo chưa đạt Thành thạo")
    .replaceAll("Mastery đã được ghi", "Mức thành thạo đã được ghi");
}

function formatReason(item: TeacherRecommendation) {
  return item.reason
    .replaceAll(item.skillCode, item.skillName)
    .replaceAll("Error Evidence", "Lỗi ghi nhận")
    .replaceAll("Mastery", "Mức thành thạo")
    .replaceAll("NOT_STARTED", item.masteryLevel === "NOT_STARTED" && item.evidenceAttemptCount > 0
      ? "Chưa làm bài đánh giá" : "Chưa bắt đầu")
    .replaceAll("NEARLY_MASTERED", "Gần thành thạo")
    .replaceAll("DEVELOPING", "Đang phát triển")
    .replaceAll("MASTERED", "Thành thạo");
}

function SkillHistoryDetails({
  studentId,
  skillCode,
}: {
  studentId: number;
  skillCode: string;
}) {
  const [open, setOpen] = useState(false);
  const history = useQuery({
    queryKey: ["teacher", "student", studentId, "history", skillCode],
    queryFn: () => teacherApi.skillHistory(studentId, skillCode),
    enabled: open,
  });

  return (
    <details
      className="teacher-skill-history"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Xem chi tiết lịch sử & lỗi ghi nhận</summary>
      {open &&
        (history.isLoading ? (
          <p role="status">Đang tải chi tiết kỹ năng…</p>
        ) : history.error ? (
          <p role="alert">{errorMessage(history.error)}</p>
        ) : (
          <div className="teacher-skill-history-body">
            <span>
              {history.data?.practice.length ?? 0} lượt luyện tập đã nộp ·{" "}
              {history.data?.assessments.length ?? 0} phiên đánh giá đã hoàn thành
            </span>
            <section aria-label="Lịch sử luyện tập" className="teacher-history-section">
              <h4>Lịch sử luyện tập</h4>
              {history.data?.practice.length ? (
                <ul>
                  {history.data.practice.map((attempt) => (
                    <li key={attempt.attemptId}>
                      <strong>
                        {attempt.exerciseCode} · lượt {attempt.attemptNumber} · {attempt.correct ? "Đúng" : "Chưa đúng"}
                      </strong>
                      <small>
                        Phiên bản {attempt.exerciseVersion} · {attempt.hintCount} gợi ý · {elapsedLabel(attempt.elapsedMs)} · nộp lúc {when(attempt.submittedAt)}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <small>Chưa có lượt luyện tập đã nộp.</small>
              )}
            </section>
            <section aria-label="Lịch sử đánh giá" className="teacher-history-section">
              <h4>Lịch sử đánh giá</h4>
              {history.data?.assessments.length ? (
                <ul>
                  {history.data.assessments.map((assessment) => (
                    <li key={assessment.sessionId}>
                      <strong>
                        Lượt {assessment.attemptNumber} · {assessment.correctCount}/{assessment.totalCount} đúng
                      </strong>
                      <small>
                        Hoàn tất lúc {when(assessment.completedAt)} · {elapsedLabel(assessment.elapsedMs)}
                      </small>
                      {assessment.attempts.length ? (
                        <details>
                          <summary>Chi tiết câu hỏi ({assessment.attempts.length})</summary>
                          <ul>
                            {assessment.attempts.map((attempt) => (
                              <li key={attempt.attemptId}>
                                <strong>
                                  {attempt.exerciseCode} · {attempt.correct ? "Đúng" : "Chưa đúng"}
                                </strong>
                                <small>
                                  Phiên bản {attempt.exerciseVersion} · {attempt.hintCount} gợi ý · {elapsedLabel(attempt.elapsedMs)}
                                </small>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <small>Không có câu trả lời được lưu cho phiên này.</small>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <small>Chưa có phiên đánh giá hoàn tất.</small>
              )}
            </section>
            {history.data?.evidencedErrors.length ? (
              <ul aria-label="Lỗi đã ghi nhận">
                {history.data.evidencedErrors.map((error) => (
                  <li key={error.code}>
                    {error.name}: {error.count} lần quan sát
                  </li>
                ))}
              </ul>
            ) : (
              <small>Chưa có lỗi nào được phân loại ở kỹ năng này.</small>
            )}
          </div>
        ))}
    </details>
  );
}

function SkillSnapshotCard({
  studentId,
  skill,
}: {
  studentId: number;
  skill: TeacherLearningSnapshot["skills"][number];
}) {
  const hasLatestAssessment =
    skill.latestAssessmentCorrect !== null && skill.latestAssessmentTotal !== null;
  const practicedWithoutAssessment = skill.masteryLevel === "NOT_STARTED" && skill.practiceAttempts > 0 && skill.completedAssessments === 0;

  return (
    <div className="teacher-profile-skill">
      <div className="teacher-profile-skill-head">
        <strong>{skill.skillName}</strong>
        <span
          className={`teacher-mastery-pill teacher-mastery-pill--${skill.masteryLevel.toLowerCase()}`}
        >
          {practicedWithoutAssessment
            ? `Đã luyện ${skill.practiceAttempts} lượt, chưa làm bài đánh giá`
            : formatMastery(skill.masteryLevel)}
        </span>
      </div>
      <div className="teacher-profile-skill-metrics">
        <span>
          Luyện tập: {skill.practiceCorrect}/{skill.practiceAttempts} đúng
          {skill.practiceHintUses > 0 ? ` · ${skill.practiceHintUses} gợi ý` : ""}
        </span>
        <span>
          Đánh giá: {skill.completedAssessments} lượt
          {hasLatestAssessment
            ? ` · gần nhất ${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal}`
            : ""}
        </span>
      </div>
      <small>{practicedWithoutAssessment
        ? `Đã luyện ${skill.practiceAttempts} lượt; mức thành thạo sẽ cập nhật sau bài đánh giá.`
        : formatExplanation(skill.explanation)}</small>
      <SkillHistoryDetails studentId={studentId} skillCode={skill.skillCode} />
    </div>
  );
}

function StudentProfile({ studentId }: { studentId: number }) {
  const snapshot = useQuery({
    queryKey: ["teacher", "student", studentId, "learning"],
    queryFn: () => teacherApi.studentLearning(studentId),
  });
  if (snapshot.isLoading) return <p>Đang tải hồ sơ học tập…</p>;
  if (snapshot.error) return <p role="alert">{errorMessage(snapshot.error)}</p>;
  if (!snapshot.data?.skills.length) return <p>Chưa có dữ liệu tiến độ.</p>;
  return (
    <div className="teacher-profile-skills">
      {snapshot.data.skills.map((skill) => (
        <SkillSnapshotCard key={skill.skillCode} studentId={studentId} skill={skill} />
      ))}
    </div>
  );
}

function StudentRowDetails({ student }: { student: TeacherStudentProgress }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{student.fullName}</summary>
      {open && <StudentProfile studentId={student.studentId} />}
    </details>
  );
}

function EvidenceOccurrenceDetails({
  classroomId,
  group,
  student,
}: {
  classroomId: number;
  group: TeacherEvidenceGroup;
  student: TeacherEvidenceGroup["students"][number];
}) {
  const [open, setOpen] = useState(false);
  const occurrences = useQuery({
    queryKey: [
      "teacher",
      "evidence-occurrences",
      classroomId,
      group.skillCode,
      group.errorCode,
      student.studentId,
    ],
    queryFn: () =>
      teacherApi.evidenceOccurrences(
        classroomId,
        group.skillCode,
        group.errorCode,
        student.studentId,
      ),
    enabled: open,
  });

  return (
    <details
      className="teacher-evidence-student tc-error-student-chip"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary title={`${student.occurrences} lần quan sát trong ${student.attemptCount} lượt làm riêng biệt`}>
        <span className="tc-error-avatar" aria-hidden="true">{studentInitials(student.fullName)}</span>
        <span className="tc-error-student-name">{student.fullName}</span>
        <span className="tc-error-student-count">{student.occurrences} lần</span>
      </summary>
      {open &&
        (occurrences.isLoading ? (
          <p role="status">Đang tải các lần làm…</p>
        ) : occurrences.error ? (
          <p role="alert">{errorMessage(occurrences.error)}</p>
        ) : !occurrences.data?.length ? (
          <p>Không có bản ghi lỗi phù hợp trong lớp này.</p>
        ) : (
          <ol className="teacher-evidence-occurrences">
            {occurrences.data.map((item: TeacherEvidenceOccurrence) => (
              <li key={item.evidenceId}>
                <strong>
                  Lượt làm #{item.attemptId} · {item.exerciseTitle} · phiên bản{" "}
                  {item.exerciseVersion}
                </strong>
                <span>
                  {CONTEXT_LABELS[item.context] ?? item.context} · lượt {item.attemptNumber} ·{" "}
                  {when(item.observedAt)}
                </span>
                <small>
                  {item.description || "Không có mô tả phân loại."}
                  {item.confidence === null
                    ? ""
                    : ` · độ tin cậy ghi nhận ${Math.round(item.confidence * 100)}%`}
                </small>
                <small>
                  Bắt đầu {when(item.startedAt)} · nộp {when(item.submittedAt)}
                </small>
              </li>
            ))}
          </ol>
        ))}
    </details>
  );
}

function studentInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts.length > 1 ? parts[parts.length - 2][0] : "") + (parts.at(-1)?.[0] ?? "?")).toLocaleUpperCase();
}

function EvidenceGroupCard({
  classroomId,
  group,
  skillName,
  maxOccurrences,
}: {
  classroomId: number;
  group: TeacherEvidenceGroup;
  skillName: string;
  maxOccurrences: number;
}) {
  const [studentSearch, setStudentSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"MOST" | "LEAST">("MOST");
  const [showAllStudents, setShowAllStudents] = useState(false);
  const matchingStudents = useMemo(() => {
    const query = studentSearch.trim().toLocaleLowerCase();
    return group.students
      .filter((student) => !query || student.fullName.toLocaleLowerCase().includes(query))
      .sort((a, b) => {
        const countOrder = sortOrder === "MOST" ? b.occurrences - a.occurrences : a.occurrences - b.occurrences;
        return countOrder || a.fullName.localeCompare(b.fullName, "vi");
      });
  }, [group.students, sortOrder, studentSearch]);
  const shownStudents = showAllStudents ? matchingStudents : matchingStudents.slice(0, 8);
  const severity = Math.max(5, Math.round((group.occurrences / Math.max(1, maxOccurrences)) * 100));

  return (
    <details className="tc-error-group">
      <summary className="tc-error-group-summary">
        <span className="tc-error-group-heading">
          <strong>{group.errorName}</strong>
          <small>{skillName}</small>
        </span>
        <span className="tc-error-group-stats">
          <span>{group.occurrences} lần</span>
          <span>{group.affectedStudents} học sinh</span>
        </span>
        <span className="tc-error-severity" role="meter" aria-valuemin={0} aria-valuemax={maxOccurrences} aria-valuenow={group.occurrences} aria-label={`Mức độ tương đối: ${group.occurrences} lần ghi nhận`}>
          <span style={{ width: `${severity}%` }} />
        </span>
      </summary>
      <div className="tc-error-group-content">
        <div className="tc-error-student-controls">
          <label className="tc-error-student-search">
            <Search aria-hidden="true" size={16} />
            <input
              type="search"
              aria-label={`Tìm học sinh trong nhóm ${group.errorName}`}
              placeholder="Tìm học sinh"
              value={studentSearch}
              onChange={(event) => setStudentSearch(event.target.value)}
            />
          </label>
          <label className="tc-error-student-sort">
            <span>Sắp xếp</span>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as "MOST" | "LEAST")}>
              <option value="MOST">Số lần nhiều nhất</option>
              <option value="LEAST">Số lần ít nhất</option>
            </select>
          </label>
        </div>
        {shownStudents.length ? (
          <ul className="teacher-evidence-students tc-error-student-list">
            {shownStudents.map((student) => (
              <li key={student.studentId}>
                <EvidenceOccurrenceDetails classroomId={classroomId} group={group} student={student} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="tc-error-no-students">Không tìm thấy học sinh trong nhóm này.</p>
        )}
        {matchingStudents.length > 8 && (
          <button type="button" className="tc-error-show-more" onClick={() => setShowAllStudents((value) => !value)}>
            {showAllStudents ? "Thu gọn" : `Xem thêm ${matchingStudents.length - 8} học sinh`}
          </button>
        )}
      </div>
    </details>
  );
}

function recommendationSummary(item: TeacherRecommendation) {
  const match = item.reason.match(/cùng loại lỗi\s+(.+?)\s+ở\s+(\d+)\s+lượt làm/i);
  const errorName = match?.[1]?.trim().replace(/[.,;:]+$/, "");
  const count = match?.[2] ?? String(item.evidenceAttemptCount);
  return {
    errorName: errorName || "Lỗi lặp lại",
    text: errorName ? `Sai '${errorName}' ${count} lượt` : `${item.evidenceAttemptCount} lượt có lỗi ghi nhận`,
  };
}

function RecommendationCard({
  item,
  onReview,
  busy,
  selected,
  onSelect,
}: {
  item: TeacherRecommendation;
  onReview: (
    id: number,
    body: { decision: "ACCEPTED" | "MODIFIED" | "REJECTED"; exerciseId?: number; title?: string },
  ) => void;
  busy: boolean;
  selected: boolean;
  onSelect: (id: number, checked: boolean) => void;
}) {
  const [exerciseId, setExerciseId] = useState(item.suggestedExerciseId);
  const [title, setTitle] = useState(`Ôn tập ${item.skillName}`);
  const practicedWithoutAssessment = item.masteryLevel === "NOT_STARTED" && item.evidenceAttemptCount > 0;
  const summary = recommendationSummary(item);

  return (
    <article className="teacher-recommendation">
      <div className="tc-recommendation-compact">
        <div className="tc-recommendation-topline">
          <div className="tc-recommendation-student">
            <span className="tc-recommendation-avatar" aria-hidden="true">{studentInitials(item.studentName)}</span>
            <span className="tc-recommendation-student-text">
              <strong>{item.studentName}</strong>
              <small>{item.skillName}</small>
            </span>
          </div>
          {item.status === "PENDING" && (
            <label className="tc-recommendation-select" aria-label={`Chọn đề xuất của ${item.studentName}`}>
              <input type="checkbox" checked={selected} onChange={(event) => onSelect(item.id, event.target.checked)} />
              <span>Chọn</span>
            </label>
          )}
        </div>
        <div className="tc-recommendation-chips">
          <span className="tc-recommendation-error-chip" title={summary.errorName}>{summary.errorName}</span>
          <span className={`teacher-status-pill teacher-status-pill--${item.status.toLowerCase()}`}>
            {RECOMMENDATION_STATUS_LABELS[item.status] ?? item.status}
          </span>
        </div>
        <p className="tc-recommendation-summary" title={summary.text}>{summary.text}</p>
      </div>

      <details className="tc-recommendation-details">
        <summary>Chi tiết</summary>
        <div className="tc-recommendation-detail-content">
          <div className="tc-recommendation-evidence-meta">
            <span className={`teacher-mastery-pill teacher-mastery-pill--${item.masteryLevel.toLowerCase()}`}>
              {practicedWithoutAssessment
                ? `Đã luyện ${item.evidenceAttemptCount} lượt, chưa làm bài đánh giá`
                : formatMastery(item.masteryLevel)}
            </span>
            <small>Quan sát gần nhất: {when(item.evidenceObservedAt)}</small>
          </div>
          <p>{formatReason(item)}</p>
          {item.status === "PENDING" ? (
            <>
              <label>
                Bài luyện tập đã duyệt
                <select value={exerciseId} onChange={(event) => setExerciseId(Number(event.target.value))}>
                  {item.exerciseChoices.map((choice) => (
                    <option key={choice.id} value={choice.id}>{choice.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Tiêu đề bài giao
                <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={150} />
              </label>
              <div className="teacher-recommendation-actions">
                <button type="button" className="button" disabled={busy} onClick={() => onReview(item.id, { decision: "ACCEPTED", title })}>
                  Duyệt và giao
                </button>
                <button type="button" disabled={busy} onClick={() => onReview(item.id, { decision: "MODIFIED", exerciseId, title })}>
                  Sửa nội dung và giao
                </button>
                <button type="button" disabled={busy} onClick={() => onReview(item.id, { decision: "REJECTED" })}>
                  Từ chối
                </button>
              </div>
            </>
          ) : item.assignmentId ? (
            <small>Đã tạo bài giao #{item.assignmentId}</small>
          ) : null}
        </div>
      </details>
    </article>
  );
}

/** Which part of this page a campus route shows. Without it the page keeps its original single-page layout. */
export type AnalyticsSection = "reports" | "errors" | "recommendations";
const ANALYTICS_HEADINGS: Record<AnalyticsSection, { title: string; sticker: string; text: string }> = {
  reports: { title: "Tiến độ của lớp", sticker: "grade", text: "Mức thành thạo, bài đã hoàn thành và kết quả đánh giá của từng học sinh." },
  errors: { title: "Phân tích lỗi", sticker: "compare", text: "Lỗi lặp lại và nhóm học sinh gặp cùng khó khăn, dựa trên bài làm thật." },
  recommendations: { title: "Đề xuất ôn tập", sticker: "leaf", text: "Hệ thống chỉ đề xuất. Giáo viên duyệt, chỉnh sửa hoặc từ chối." },
};

export function TeacherAnalyticsPage({ section }: { section?: AnalyticsSection } = {}) {
  const campus = useTeacherCampus();
  const inCampus = Boolean(campus && section);
  const show = (part: AnalyticsSection) => !inCampus || section === part;
  const { profile } = useAuth();
  const pendingApproval =
    Boolean(profile?.teacherApprovalStatus) && profile?.teacherApprovalStatus !== "APPROVED";
  const cache = useQueryClient();
  const [localClassroomId, setLocalClassroomId] = useState<number | null>(null);
  const classroomId = inCampus && campus ? campus.classId : localClassroomId;
  const setClassroomId = inCampus && campus ? campus.setClassId : setLocalClassroomId;
  const [notice, setNotice] = useState("");
  const [selectedErrorSkill, setSelectedErrorSkill] = useState("");
  const [recommendationFilter, setRecommendationFilter] = useState<RecommendationFilter>("ALL");
  const [recommendationSearch, setRecommendationSearch] = useState("");
  const [selectedRecommendationIds, setSelectedRecommendationIds] = useState<Set<number>>(() => new Set());
  const [recommendationVisibleCounts, setRecommendationVisibleCounts] = useState<Record<string, number>>({});
  const [progressSkillCode, setProgressSkillCode] = useState("");
  const [progressActivity, setProgressActivity] = useState<TeacherProgressFilters["activity"]>();
  const [progressFromDate, setProgressFromDate] = useState("");
  const [progressToDate, setProgressToDate] = useState("");
  useEffect(() => {
    // The campus header switches class for every page: start each class with clear filters.
    if (!inCampus) return;
    setProgressSkillCode("");
    setProgressActivity(undefined);
    setProgressFromDate("");
    setProgressToDate("");
    setSelectedRecommendationIds(new Set());
    setRecommendationVisibleCounts({});
  }, [classroomId, inCampus]);

  const classes = useQuery({
    queryKey: ["teacher", "classes"],
    queryFn: teacherApi.classes,
    enabled: !pendingApproval,
  });

  useEffect(() => {
    if (classroomId === null && classes.data?.length) setClassroomId(classes.data[0].id);
  }, [classroomId, classes.data, setClassroomId]);

  const invalidProgressPeriod = Boolean(
    progressFromDate && progressToDate && progressFromDate > progressToDate,
  );
  const progressFilters = useMemo<TeacherProgressFilters>(() => ({
    ...(progressSkillCode ? { skillCode: progressSkillCode } : {}),
    ...(progressActivity ? { activity: progressActivity } : {}),
    ...(progressFromDate ? { from: localDateBoundary(progressFromDate) } : {}),
    ...(progressToDate ? { to: localDateBoundary(progressToDate, 1) } : {}),
  }), [progressSkillCode, progressActivity, progressFromDate, progressToDate]);

  const progress = useQuery({
    queryKey: ["teacher", "class-progress", classroomId, progressFilters],
    queryFn: () => teacherApi.classProgress(classroomId ?? 0, progressFilters),
    enabled: !pendingApproval && classroomId !== null && !invalidProgressPeriod,
  });
  const content = useQuery({
    queryKey: ["teacher", classroomId, "content"],
    queryFn: () => teacherApi.content(classroomId ?? 0),
    enabled: !pendingApproval && classroomId !== null,
  });
  const groups = useQuery({
    queryKey: ["teacher", "evidence-groups", classroomId],
    queryFn: () => teacherApi.evidenceGroups(classroomId ?? 0),
    enabled: !pendingApproval && classroomId !== null,
  });
  const difficultyGroups = useQuery({
    queryKey: ["teacher", "difficulty-groups", classroomId],
    queryFn: () => teacherApi.difficultyGroups(classroomId ?? 0),
    enabled: !pendingApproval && classroomId !== null,
  });
  const recommendations = useQuery({
    queryKey: ["teacher", "recommendations", classroomId],
    queryFn: () => teacherApi.recommendations(classroomId ?? 0),
    enabled: !pendingApproval && classroomId !== null,
  });

  const skillNames = useMemo(
    () =>
      new Map(
        content.data
          ?.filter((item) => item.skillCode && item.skillName)
          .map((item) => [item.skillCode as string, item.skillName as string]) ?? [],
      ),
    [content.data],
  );

  const summary = useMemo(() => {
    const students = progress.data?.students ?? [];
    const totalStudents = students.length;
    const totalAssigned = students.reduce((sum, item) => sum + item.assignedWork, 0);
    const totalCompleted = students.reduce((sum, item) => sum + item.completedWork, 0);
    const accuracyValues = students
      .map((item) => item.assessmentAccuracyPercent)
      .filter((value): value is number => value !== null);
    const averageAccuracy = accuracyValues.length
      ? Math.round(accuracyValues.reduce((sum, value) => sum + value, 0) / accuracyValues.length)
      : null;
    return { totalStudents, totalAssigned, totalCompleted, averageAccuracy };
  }, [progress.data?.students]);

  const refresh = useMutation({
    mutationFn: () => teacherApi.refreshRecommendations(classroomId ?? 0),
    onSuccess: async () => {
      setNotice("Đã cập nhật đề xuất ôn tập theo dữ liệu làm bài mới nhất.");
      await cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classroomId] });
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const review = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number;
      body: Parameters<typeof teacherApi.reviewRecommendation>[1];
    }) => body.decision === "REJECTED"
      ? teacherApi.reviewRecommendation(id, body)
      : confirmSimilarAssignment((confirmed) =>
          teacherApi.reviewRecommendation(id, body, confirmed)),
    onSuccess: async (result, variables) => {
      setSelectedRecommendationIds((current) => {
        const next = new Set(current);
        next.delete(variables.id);
        return next;
      });
      setNotice(
        result.assignmentId
          ? `Đã tạo bài luyện tập #${result.assignmentId}.`
          : "Đã lưu quyết định.",
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classroomId] }),
        cache.invalidateQueries({ queryKey: ["teacher", classroomId, "assignments"] }),
        cache.invalidateQueries({ queryKey: ["teacher", "class-progress", classroomId] }),
      ]);
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const batchReview = useMutation({
    mutationFn: ({ recommendationIds }: { recommendationIds: number[] }) =>
      confirmSimilarAssignment((confirmed) =>
        teacherApi.reviewRecommendationGroup(
          classroomId ?? 0,
          { recommendationIds, decision: "ACCEPTED" },
          confirmed,
        )),
    onSuccess: async (result, variables) => {
      setSelectedRecommendationIds((current) => {
        const next = new Set(current);
        variables.recommendationIds.forEach((id) => next.delete(id));
        return next;
      });
      setNotice(
        result.assignmentId
          ? `Đã duyệt ${variables.recommendationIds.length} đề xuất và tạo bài luyện tập #${result.assignmentId}.`
          : `Đã duyệt ${variables.recommendationIds.length} đề xuất.`,
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["teacher", "recommendations", classroomId] }),
        cache.invalidateQueries({ queryKey: ["teacher", classroomId, "assignments"] }),
        cache.invalidateQueries({ queryKey: ["teacher", "class-progress", classroomId] }),
      ]);
    },
    onError: (error) => setNotice(errorMessage(error)),
  });

  const busy = refresh.isPending || review.isPending || batchReview.isPending;
  const Frame = inCampus ? Fragment : TeacherLayout;
  const visibleEvidenceGroups = (groups.data ?? []).filter(
    (group) => !selectedErrorSkill || group.skillCode === selectedErrorSkill,
  );
  const maxErrorOccurrences = Math.max(1, ...visibleEvidenceGroups.map((group) => group.occurrences));
  const recommendationStatusCounts = useMemo(() => {
    const all = recommendations.data ?? [];
    return {
      ALL: all.length,
      PENDING: all.filter((item) => item.status === "PENDING").length,
      DELIVERED: all.filter((item) => item.status === "ACCEPTED" || item.status === "MODIFIED").length,
      REJECTED: all.filter((item) => item.status === "REJECTED").length,
    } satisfies Record<RecommendationFilter, number>;
  }, [recommendations.data]);
  const visibleRecommendationGroups = useMemo(() => {
    const query = recommendationSearch.trim().toLocaleLowerCase();
    const filtered = (recommendations.data ?? []).filter((item) => {
      const matchesStatus = recommendationFilter === "ALL"
        || (recommendationFilter === "PENDING" && item.status === "PENDING")
        || (recommendationFilter === "DELIVERED" && (item.status === "ACCEPTED" || item.status === "MODIFIED"))
        || (recommendationFilter === "REJECTED" && item.status === "REJECTED");
      if (!matchesStatus) return false;
      if (!query) return true;
      const summary = recommendationSummary(item);
      return `${item.studentName} ${item.skillName} ${summary.errorName}`.toLocaleLowerCase().includes(query);
    });
    const bySkill = new Map<string, TeacherRecommendation[]>();
    filtered.forEach((item) => {
      const items = bySkill.get(item.skillCode) ?? [];
      items.push(item);
      bySkill.set(item.skillCode, items);
    });
    return [...bySkill.entries()]
      .map(([skillCode, items]) => ({
        skillCode,
        skillName: items[0]?.skillName ?? skillCode,
        items: items.sort((a, b) => a.studentName.localeCompare(b.studentName, "vi")),
      }))
      .sort((a, b) => a.skillName.localeCompare(b.skillName, "vi"));
  }, [recommendations.data, recommendationFilter, recommendationSearch]);

  return (
    <Frame>
      <div className={`teacher-analytics${inCampus && section === "reports" ? " tc-reports" : ""}${inCampus && section === "errors" ? " tc-errors" : ""}${inCampus && section === "recommendations" ? " tc-recommendations" : ""}`}>
        {inCampus && section === "reports" && <section className="hero tc-reports-hero" aria-labelledby="tc-reports-title">
          <div dangerouslySetInnerHTML={{ __html: ANALYTICS_SCENE }} style={{ display: "contents" }} />
          <CatBuddy lines={["Ô màu đỏ là kỹ năng cả lớp còn yếu, xem trước nhé!"]} />
          <div className="tc-reports-hero-copy">
            <span className="tc-reports-eyebrow">BÁO CÁO LỚP HỌC</span>
            <h2 id="tc-reports-title">Tiến độ của lớp</h2>
            <p>{ANALYTICS_HEADINGS.reports.text}</p>
          </div>
        </section>}
        {inCampus && section === "errors" && <section className="hero tc-errors-hero" aria-labelledby="tc-errors-title">
          <div dangerouslySetInnerHTML={{ __html: ANALYTICS_SCENE }} style={{ display: "contents" }} />
          <CatBuddy lines={groups.data?.length ? [`Lỗi hay gặp nhất là '${groups.data[0].errorName}'.`] : ["Mình cùng xem lỗi cần chú ý nhé!"]} />
          <div className="tc-errors-hero-copy">
            <span className="tc-errors-eyebrow">BẰNG CHỨNG HỌC TẬP</span>
            <h2 id="tc-errors-title">Phân tích lỗi</h2>
            <p>{ANALYTICS_HEADINGS.errors.text}</p>
          </div>
        </section>}
        {inCampus && section === "recommendations" && <section className="hero tc-recommendations-hero" aria-labelledby="tc-recommendations-title">
          <div dangerouslySetInnerHTML={{ __html: ANALYTICS_SCENE }} style={{ display: "contents" }} />
          <CatBuddy lines={[`Có ${recommendationStatusCounts.PENDING} đề xuất đang chờ cô/thầy duyệt.`]} />
          <div className="tc-recommendations-hero-copy">
            <span className="tc-recommendations-eyebrow">HỖ TRỢ ĐÚNG LÚC</span>
            <h2 id="tc-recommendations-title">Đề xuất ôn tập</h2>
            <p>{ANALYTICS_HEADINGS.recommendations.text}</p>
            {!pendingApproval && <button className="btn yellow" type="button" disabled={busy} onClick={() => refresh.mutate()}>
              Cập nhật từ dữ liệu thật
            </button>}
          </div>
        </section>}
        {!inCampus && <header>
          <h1>Tiến độ và cá nhân hóa</h1>
          <p>
            Tổng hợp từ lượt luyện tập, bài đánh giá, mức độ thành thạo và lỗi lặp lại đã ghi nhận
            của học sinh.
          </p>
        </header>}

        {pendingApproval ? (
          <section className="card teacher-panel" role="alert">
            <h2>Tài khoản giáo viên đang chờ phê duyệt</h2>
            <p>
              Quản trị viên cần duyệt tài khoản giáo viên trước khi bạn có thể xem tiến độ lớp và
              đề xuất học tập.
            </p>
          </section>
        ) : (
          <>
            {notice && (
              <p role="status" className="teacher-notice">
                {notice}
              </p>
            )}
            {classes.isLoading && <p>Đang tải danh sách lớp…</p>}
            {classes.error && <p role="alert">{errorMessage(classes.error)}</p>}

            {inCampus && !classes.isLoading && !classes.data?.length && (
              <section className="card teacher-panel tc-empty">
                <h2>Bạn chưa có lớp học nào</h2>
                <p>Tạo lớp và thêm học sinh để xem tiến độ.</p>
              </section>
            )}
            {!inCampus && <section className="card teacher-panel">
              <label>
                Chọn lớp
                <select
                  value={classroomId ?? ""}
                    onChange={(event) => {
                      setClassroomId(Number(event.target.value));
                      setProgressSkillCode("");
                      setProgressActivity(undefined);
                      setProgressFromDate("");
                      setProgressToDate("");
                    }}
                >
                  {!classes.data?.length && <option value="">Chưa có lớp</option>}
                  {classes.data?.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </section>}

            {classroomId !== null && (
              <>
                {show("reports") && <section className={`card teacher-panel${inCampus && section === "reports" ? " tc-reports-panel" : ""}`}>
                  {!inCampus && <h2>Tiến độ lớp</h2>}
                  <div className="teacher-filter-row" aria-label="Bộ lọc tiến độ lớp">
                    <label>
                      Kỹ năng
                      <select
                        aria-label="Lọc tiến độ theo kỹ năng"
                        value={progressSkillCode}
                        onChange={(event) => setProgressSkillCode(event.target.value)}
                      >
                        <option value="">Tất cả kỹ năng</option>
                        {[...new Set((content.data ?? []).map((item) => item.skillCode).filter(
                          (code): code is string => Boolean(code),
                        ))].sort().map((code) => (
                          <option key={code} value={code}>{skillNames.get(code) ?? code}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Hoạt động
                      <select
                        aria-label="Lọc tiến độ theo hoạt động"
                        value={progressActivity ?? ""}
                        onChange={(event) => setProgressActivity(
                          event.target.value === "" ? undefined : event.target.value as TeacherProgressFilters["activity"],
                        )}
                      >
                        <option value="">Tất cả hoạt động</option>
                        <option value="PRACTICE">Luyện tập</option>
                        <option value="ASSESSMENT">Đánh giá</option>
                      </select>
                    </label>
                    <label>
                      Từ ngày
                      <input
                        aria-label="Lọc tiến độ từ ngày"
                        type="date"
                        value={progressFromDate}
                        onChange={(event) => setProgressFromDate(event.target.value)}
                      />
                    </label>
                    <label>
                      Đến ngày
                      <input
                        aria-label="Lọc tiến độ đến ngày"
                        type="date"
                        value={progressToDate}
                        onChange={(event) => setProgressToDate(event.target.value)}
                      />
                    </label>
                  </div>
                  <p>
                    Bài giao được lọc theo ngày giao; kết quả Assessment theo ngày hoàn tất.
                    Mastery là mức hiện tại của Skill đang chọn, độc lập với bộ lọc hoạt động/thời gian;
                    đây không phải ảnh chụp lịch sử.
                  </p>
                  {invalidProgressPeriod && (
                    <p role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>
                  )}
                  {progress.isLoading ? (
                    <p>Đang tải…</p>
                  ) : progress.error ? (
                    <p role="alert">{errorMessage(progress.error)}</p>
                  ) : !progress.data?.students.length ? (
                    <p>Lớp chưa có học sinh.</p>
                  ) : (
                    <>
                      <div className="teacher-analytics-kpis" aria-label="Tóm tắt tiến độ lớp">
                        <div className="teacher-analytics-kpi">
                          {inCampus && section === "reports" && <Sticker name="kids" />}
                          <strong>{summary.totalStudents}</strong>
                          <span>Học sinh</span>
                        </div>
                        <div className="teacher-analytics-kpi">
                          {inCampus && section === "reports" && <Sticker name="tasks" />}
                          <strong>
                            {summary.totalCompleted}/{summary.totalAssigned}
                          </strong>
                          <span>Bài giao đã hoàn thành</span>
                        </div>
                        <div className="teacher-analytics-kpi">
                          {inCampus && section === "reports" && <Sticker name="grade" />}
                          <strong>
                            {summary.averageAccuracy === null
                              ? "Chưa có"
                              : `${summary.averageAccuracy}%`}
                          </strong>
                          <span>Độ chính xác đánh giá TB</span>
                        </div>
                      </div>
                      <div className="teacher-progress-table-wrap">
                        <table className="teacher-progress-table">
                          <thead>
                            <tr>
                              <th>Học sinh</th>
                              <th>Mastery hiện tại: thành thạo</th>
                              <th>Đang phát triển</th>
                              <th>Đã đánh giá</th>
                              <th>Bài hoàn thành</th>
                              <th>Đánh giá đúng</th>
                            </tr>
                          </thead>
                          <tbody>
                            {progress.data.students.map((student) => (
                              <tr key={student.studentId}>
                                <td>
                                  <StudentRowDetails student={student} />
                                </td>
                                <td>{student.masteredSkills}</td>
                                <td>{student.developingSkills}</td>
                                <td>{student.assessedSkills}</td>
                                <td>
                                  {student.completedWork}/{student.assignedWork}
                                </td>
                                <td>
                                  {student.assessmentAccuracyPercent === null
                                    ? "Chưa có"
                                    : `${student.assessmentAccuracyPercent}%`}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>}

                {show("errors") && <section className={`card teacher-panel${inCampus && section === "errors" ? " tc-errors-evidence" : ""}`}>
                  <h2>{inCampus && section === "errors" && <Sticker name="compare" />}Nhóm lỗi thường gặp</h2>
                  <p className="tc-error-threshold">
                    Ngưỡng nhóm: 2 lượt làm riêng biệt.
                    <span className="tc-error-threshold-info" tabIndex={0} title="Một lỗi đơn lẻ chưa đủ bằng chứng về khó khăn lặp lại; nhóm được tạo khi cùng loại lỗi xuất hiện trong ít nhất 2 lượt làm khác nhau.">
                      <Info aria-hidden="true" size={15} />
                    </span>
                  </p>
                  {content.error && (
                    <p role="alert">Không tải được tên đầy đủ của kỹ năng: {errorMessage(content.error)}</p>
                  )}
                  {groups.isLoading ? (
                    <p>Đang tải…</p>
                  ) : groups.error ? (
                    <p role="alert">{errorMessage(groups.error)}</p>
                  ) : !groups.data?.length ? (
                    <p>Chưa có lỗi ghi nhận để nhóm học sinh.</p>
                  ) : (
                    <>
                    <label>
                      Lọc theo kỹ năng
                      <select
                        aria-label="Lọc nhóm lỗi theo kỹ năng"
                        value={selectedErrorSkill}
                        onChange={(event) => setSelectedErrorSkill(event.target.value)}
                      >
                        <option value="">Tất cả kỹ năng</option>
                        {[...new Set(groups.data.map((group) => group.skillCode))].map((code) => (
                          <option key={code} value={code}>
                            {skillNames.get(code) ?? code}
                          </option>
                        ))}
                      </select>
                    </label>
                    {!visibleEvidenceGroups.length ? (
                      <p>Không có nhóm lỗi ghi nhận cho kỹ năng này.</p>
                    ) : <div className="tc-error-groups">
                      {visibleEvidenceGroups.map((group) => (
                        <EvidenceGroupCard
                          key={`${group.skillCode}-${group.errorCode}`}
                          classroomId={classroomId}
                          group={group}
                          skillName={skillNames.get(group.skillCode) ?? "Kỹ năng"}
                          maxOccurrences={maxErrorOccurrences}
                        />
                      ))}
                    </div>
                    }
                    </>
                  )}
                </section>}

                {show("errors") && <section className={`card teacher-panel${inCampus && section === "errors" ? " tc-errors-difficulty" : ""}`}>
                  <h2>{inCampus && section === "errors" && <Sticker name="support" />}Nhóm học sinh theo bằng chứng khó khăn</h2>
                  <p>
                    Nhóm ổn định cần cùng loại lỗi trong ít nhất hai lượt làm hợp lệ riêng biệt của một học sinh.
                    Nhóm kỹ năng liên quan hiện được xác định tạm thời bằng các Skill cùng xuất hiện trong một bài học đã xuất bản;
                    đây là giả định triển khai cần nhóm xác nhận, không phải chẩn đoán và không tự giao bài.
                  </p>
                  {difficultyGroups.isLoading ? (
                    <p>Đang tải…</p>
                  ) : difficultyGroups.error ? (
                    <p role="alert">{errorMessage(difficultyGroups.error)}</p>
                  ) : !difficultyGroups.data?.length ? (
                    <p>Chưa có đủ bằng chứng để tạo nhóm.</p>
                  ) : (
                    <ul className="teacher-list">
                      {difficultyGroups.data.map((group) => (
                        <li key={`${group.lessonId}-${group.errorCode}-${group.patternStatus}`}>
                          <div>
                            <strong>{group.lessonTitle} · {group.errorName}</strong>
                            <small>
                              {difficultyStatusLabel(group.patternStatus)} · {group.occurrences} lần ghi nhận ·
                              Skill: {group.skillCodes.map((code) => skillNames.get(code) ?? code).join(", ")}
                            </small>
                            <ul className="teacher-evidence-students">
                              {group.students.map((student) => (
                                <li key={student.studentId}>
                                  <strong>{student.fullName}</strong>
                                  <small>
                                    {student.attemptCount} lượt làm riêng biệt · {student.occurrences} lần ghi nhận ·
                                    quan sát gần nhất {when(student.lastObservedAt)}
                                  </small>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>}

                {show("recommendations") && <section className={`card teacher-panel${inCampus && section === "recommendations" ? " tc-recommendations-panel" : ""}`}>
                  {!inCampus && <div className="teacher-analytics-heading">
                    <h2>Đề xuất ôn tập có giải thích</h2>
                    <button
                      className="button"
                      type="button"
                      disabled={busy}
                      onClick={() => refresh.mutate()}
                    >
                      Cập nhật từ dữ liệu thật
                    </button>
                  </div>}
                  <p>Giáo viên duyệt, chỉnh sửa hoặc từ chối; hệ thống không tự giao bài.</p>
                  {recommendations.isLoading ? (
                    <p>Đang tải…</p>
                  ) : recommendations.error ? (
                    <p role="alert">{errorMessage(recommendations.error)}</p>
                  ) : !recommendations.data?.length ? (
                    <p>Chưa có đề xuất. Bấm cập nhật để tìm các lỗi lặp lại mới.</p>
                  ) : (
                    <>
                      <div className="tc-recommendation-controls">
                        <div className="tc-recommendation-filters" role="group" aria-label="Lọc đề xuất theo trạng thái">
                          {(["ALL", "PENDING", "DELIVERED", "REJECTED"] as RecommendationFilter[]).map((filter) => (
                            <button
                              key={filter}
                              type="button"
                              aria-pressed={recommendationFilter === filter}
                              className={recommendationFilter === filter ? "is-active" : ""}
                              onClick={() => setRecommendationFilter(filter)}
                            >
                              {RECOMMENDATION_FILTER_LABELS[filter]}
                              <span>{recommendationStatusCounts[filter]}</span>
                            </button>
                          ))}
                        </div>
                        <label className="tc-recommendation-search">
                          <Search aria-hidden="true" size={16} />
                          <input
                            type="search"
                            aria-label="Tìm học sinh, kỹ năng hoặc lỗi"
                            placeholder="Tìm học sinh hoặc lỗi"
                            value={recommendationSearch}
                            onChange={(event) => setRecommendationSearch(event.target.value)}
                          />
                        </label>
                      </div>
                      {!visibleRecommendationGroups.length ? (
                        <p className="tc-recommendation-empty">Không có đề xuất phù hợp với bộ lọc này.</p>
                      ) : (
                        <div className="tc-recommendation-groups">
                          {visibleRecommendationGroups.map((group) => {
                            const pendingIds = group.items.filter((item) => item.status === "PENDING").map((item) => item.id);
                            const selectedIds = pendingIds.filter((id) => selectedRecommendationIds.has(id));
                            const groupFullySelected = pendingIds.length > 0 && selectedIds.length === pendingIds.length;
                            const visibleCount = recommendationVisibleCounts[group.skillCode] ?? 8;
                            const visibleItems = group.items.slice(0, visibleCount);

                            return (
                              <section className="tc-recommendation-skill-group" key={group.skillCode}>
                                <div className="tc-recommendation-group-head">
                                  <div>
                                    <h3>{group.skillName}</h3>
                                    <small>{group.items.length} đề xuất</small>
                                  </div>
                                  {pendingIds.length > 0 && (
                                    <div className="tc-recommendation-bulk-actions">
                                      <label>
                                        <input
                                          type="checkbox"
                                          checked={groupFullySelected}
                                          onChange={(event) => {
                                            const checked = event.target.checked;
                                            setSelectedRecommendationIds((current) => {
                                              const next = new Set(current);
                                              pendingIds.forEach((id) => checked ? next.add(id) : next.delete(id));
                                              return next;
                                            });
                                          }}
                                        />
                                        Chọn cả nhóm
                                      </label>
                                      <button
                                        type="button"
                                        disabled={!selectedIds.length || selectedIds.length > 60 || busy}
                                        title={selectedIds.length > 60 ? "API cho phép duyệt tối đa 60 đề xuất mỗi lần." : undefined}
                                        onClick={() => batchReview.mutate({ recommendationIds: selectedIds })}
                                      >
                                        Duyệt {selectedIds.length} đã chọn
                                      </button>
                                      {selectedIds.length > 60 && <small>Chọn tối đa 60 đề xuất mỗi lần.</small>}
                                    </div>
                                  )}
                                </div>
                                <div className="teacher-recommendations">
                                  {visibleItems.map((item) => (
                                    <RecommendationCard
                                      key={item.id}
                                      item={item}
                                      busy={busy}
                                      selected={selectedRecommendationIds.has(item.id)}
                                      onSelect={(id, checked) => setSelectedRecommendationIds((current) => {
                                        const next = new Set(current);
                                        checked ? next.add(id) : next.delete(id);
                                        return next;
                                      })}
                                      onReview={(id, body) => review.mutate({ id, body })}
                                    />
                                  ))}
                                </div>
                                {group.items.length > visibleItems.length && (
                                  <button
                                    type="button"
                                    className="tc-recommendation-show-more"
                                    onClick={() => setRecommendationVisibleCounts((current) => ({
                                      ...current,
                                      [group.skillCode]: group.items.length,
                                    }))}
                                  >
                                    Xem thêm {group.items.length - visibleItems.length}
                                  </button>
                                )}
                                {visibleCount >= group.items.length && group.items.length > 8 && (
                                  <button
                                    type="button"
                                    className="tc-recommendation-show-more"
                                    onClick={() => setRecommendationVisibleCounts((current) => ({ ...current, [group.skillCode]: 8 }))}
                                  >
                                    Thu gọn
                                  </button>
                                )}
                              </section>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </section>}
              </>
            )}
          </>
        )}
      </div>
    </Frame>
  );
}
