import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  GraduationCap,
  Info,
  Layers,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { ApiError } from "../../api/client";
import { useAuth } from "../../app/auth";
import {
  studentProfileApi,
  type Activity,
  type AssessmentDetail,
  type HistoryItem,
  type PracticeDetail,
  type Skill,
} from "./api";

const real = import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real";

const masteryLabels: Record<string, string> = {
  MASTERED: "Đã thành thạo",
  NEARLY_MASTERED: "Gần thành thạo",
  DEVELOPING: "Đang phát triển",
  NOT_STARTED: "Chưa đủ dữ liệu",
};

function formatDate(value: string | null) {
  if (!value) return "Chưa có thời gian";
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf())
    ? "Chưa có thời gian"
    : parsed.toLocaleString("vi-VN");
}

function formatScore(correct: number | null, total: number | null) {
  return correct === null || total === null
    ? "Chưa có kết quả"
    : `${correct}/${total} câu đúng`;
}

function formatCurriculumPath(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" · ");
}

function gradeLabel(skill: Pick<Skill, "gradeNumber" | "gradeName">) {
  if (skill.gradeName && skill.gradeName.trim()) return skill.gradeName;
  if (skill.gradeNumber) return `Lớp ${skill.gradeNumber}`;
  return null;
}

function masteryStep(level: string | null) {
  if (level === "MASTERED") return 3;
  if (level === "NEARLY_MASTERED") return 2;
  if (level === "DEVELOPING") return 1;
  return 0;
}

function ratioPercent(part: number, total: number) {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((part / total) * 100)));
}

export function lessonPath(code: string) {
  if (code === "L-NUM-COUNT") return "lesson-num-count";
  if (code === "LESSON-NUM-READ") return "lesson-num-read";
  if (code === "LESSON-NUM-WRITE") return "lesson-num-write";
  if (code === "L-NUM-ORDER") return "lesson-num-order";
  return code.toLowerCase().replace(/^l-/, "lesson-");
}

function masteryBadgeClass(level: string | null) {
  if (level === "MASTERED") return "profile-badge is-mastered";
  if (level === "NEARLY_MASTERED") return "profile-badge is-nearly";
  if (level === "DEVELOPING") return "profile-badge is-developing";
  return "profile-badge is-none";
}

function masteryDisplay(level: string | null) {
  if (!level || level === "NOT_STARTED") return "Chưa đủ dữ liệu";
  const label = masteryLabels[level];
  return label ? `${label} (thử nghiệm)` : "Chưa đủ dữ liệu";
}

function isInaccessible(error: unknown) {
  return (
    error instanceof ApiError && (error.status === 403 || error.status === 404)
  );
}

function NoRealData() {
  return (
    <div className="profile-notice" role="status">
      <Info aria-hidden="true" size={20} />
      <p>Thông tin học tập thật chưa khả dụng trong chế độ này.</p>
    </div>
  );
}

function ErrorMessage({
  error,
  onRetry,
}: {
  error?: unknown;
  onRetry?: () => void;
}) {
  const denied = isInaccessible(error);
  return (
    <div className="profile-error" role="alert">
      <CircleAlert aria-hidden="true" size={20} />
      <div>
        <p>
          {denied
            ? "Không tìm thấy hoặc em không có quyền xem bài làm này."
            : "Chưa tải được dữ liệu. Em hãy thử lại nhé."}
        </p>
        {!denied && onRetry ? (
          <button
            type="button"
            className="button secondary profile-retry-button"
            onClick={onRetry}
          >
            <RefreshCw aria-hidden="true" size={16} />
            Thử lại
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Pages({
  page,
  hasMore,
  setPage,
}: {
  page: number;
  hasMore: boolean;
  setPage: (page: number) => void;
}) {
  return (
    <div className="profile-pagination" aria-label="Chuyển trang">
      <button
        type="button"
        className="button secondary"
        disabled={page === 0}
        onClick={() => setPage(page - 1)}
      >
        <ChevronLeft aria-hidden="true" size={18} />
        Trang trước
      </button>
      <span className="profile-page-indicator">Trang {page + 1}</span>
      <button
        type="button"
        className="button secondary"
        disabled={!hasMore}
        onClick={() => setPage(page + 1)}
      >
        Trang tiếp
        <ChevronRight aria-hidden="true" size={18} />
      </button>
    </div>
  );
}

function SkillStageBar({ level }: { level: string | null }) {
  const step = masteryStep(level);
  const tone =
    step === 3
      ? "is-mastered"
      : step === 2
        ? "is-nearly"
        : step === 1
          ? "is-developing"
          : "is-none";
  const stageCaption =
    step === 0
      ? "Chưa đánh giá (0/3 mức)"
      : `Mức ${step}/3 · ${masteryDisplay(level)}`;

  return (
    <div className="profile-stage-wrap" aria-label={stageCaption}>
      <div className="profile-stage-track" aria-hidden="true">
        {[1, 2, 3].map((segment) => (
          <span
            key={segment}
            className={`profile-stage-segment ${segment <= step ? `is-filled ${tone}` : ""}`}
          />
        ))}
      </div>
      <span className="profile-stage-caption">
        {step === 0 ? "Chưa có mức đánh giá" : `Mức ${step}/3`}
      </span>
    </div>
  );
}

function ScoreMeterBar({
  correct,
  total,
  label,
}: {
  correct: number | null;
  total: number | null;
  label?: string;
}) {
  if (correct === null || total === null || total <= 0) return null;
  const percent = ratioPercent(correct, total);
  const tone =
    percent >= 80 ? "is-mastered" : percent >= 60 ? "is-nearly" : "is-developing";

  return (
    <div className="profile-score-bar-wrap">
      {label ? <span className="profile-score-bar-label">{label}</span> : null}
      <div
        className="profile-bar-track"
        role="progressbar"
        aria-label={label ?? "Tỷ lệ câu đúng"}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={correct}
      >
        <div
          className={`profile-bar-fill ${tone}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <strong className="profile-score-bar-value">
        {correct}/{total}
      </strong>
    </div>
  );
}

function ProgressOverviewCharts({
  skills,
  scopeLabel,
}: {
  skills: Skill[];
  scopeLabel: string;
}) {
  const total = skills.length;
  if (total === 0) return null;

  const practicedCount = skills.filter((skill) => skill.practiceCount > 0).length;
  const assessedCount = skills.filter((skill) => skill.hasSnapshotHistory).length;
  const masteredCount = skills.filter(
    (skill) => skill.recordedMastery === "MASTERED",
  ).length;
  const nearlyCount = skills.filter(
    (skill) => skill.recordedMastery === "NEARLY_MASTERED",
  ).length;
  const developingCount = skills.filter(
    (skill) => skill.recordedMastery === "DEVELOPING",
  ).length;
  const unassessedCount = Math.max(
    0,
    total - masteredCount - nearlyCount - developingCount,
  );

  const practicedPercent = ratioPercent(practicedCount, total);
  const assessedPercent = ratioPercent(assessedCount, total);

  const segments = [
    {
      key: "mastered",
      label: "Đã thành thạo (thử nghiệm)",
      count: masteredCount,
      tone: "is-mastered",
    },
    {
      key: "nearly",
      label: "Gần thành thạo (thử nghiệm)",
      count: nearlyCount,
      tone: "is-nearly",
    },
    {
      key: "developing",
      label: "Đang phát triển (thử nghiệm)",
      count: developingCount,
      tone: "is-developing",
    },
    {
      key: "none",
      label: "Chưa đủ dữ liệu",
      count: unassessedCount,
      tone: "is-none",
    },
  ];

  return (
    <section
      className="profile-visual-panel"
      aria-label={`Biểu đồ tiến độ ${scopeLabel}`}
    >
      <div className="profile-visual-card">
        <h3>Tiến độ hoàn thành ({scopeLabel})</h3>
        <div className="profile-coverage-list">
          <div className="profile-coverage-row">
            <div className="profile-coverage-meta">
              <span>Bài học đã luyện tập</span>
              <strong>
                {practicedCount}/{total} bài ({practicedPercent}%)
              </strong>
            </div>
            <div
              className="profile-bar-track is-large"
              role="progressbar"
              aria-label={`Bài học đã luyện tập trong ${scopeLabel}`}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={practicedCount}
            >
              <div
                className="profile-bar-fill is-nearly"
                style={{ width: `${practicedPercent}%` }}
              />
            </div>
          </div>
          <div className="profile-coverage-row">
            <div className="profile-coverage-meta">
              <span>Kỹ năng có kết quả đánh giá đã lưu</span>
              <strong>
                {assessedCount}/{total} kỹ năng ({assessedPercent}%)
              </strong>
            </div>
            <div
              className="profile-bar-track is-large"
              role="progressbar"
              aria-label={`Kỹ năng có kết quả đánh giá trong ${scopeLabel}`}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={assessedCount}
            >
              <div
                className="profile-bar-fill is-mastered"
                style={{ width: `${assessedPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="profile-visual-card">
        <h3>Phân bố mức ghi nhận theo kỹ năng</h3>
        <p className="profile-muted">
          Dựa trên kết quả đánh giá đã lưu (thử nghiệm) trên tổng số {total} kỹ năng.
        </p>
        <div
          className="profile-stacked-bar"
          role="img"
          aria-label={`Phân bố ${total} kỹ năng: ${masteredCount} đã thành thạo, ${nearlyCount} gần thành thạo, ${developingCount} đang phát triển, ${unassessedCount} chưa đủ dữ liệu`}
        >
          {segments
            .filter((segment) => segment.count > 0)
            .map((segment) => (
              <span
                key={segment.key}
                className={`profile-stacked-segment ${segment.tone}`}
                style={{ width: `${(segment.count / total) * 100}%` }}
                title={`${segment.label}: ${segment.count}/${total}`}
              />
            ))}
        </div>
        <ul className="profile-chart-legend">
          {segments.map((segment) => (
            <li key={segment.key}>
              <span className={`profile-legend-dot ${segment.tone}`} aria-hidden="true" />
              <span>{segment.label}</span>
              <strong>{segment.count}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ScoreTrend({ items }: { items: HistoryItem[] }) {
  const points = items.filter(
    (item) =>
      item.snapshotAvailable &&
      item.correctCount !== null &&
      item.totalCount !== null &&
      item.totalCount > 0,
  );
  if (points.length < 2) {
    return (
      <p className="profile-muted">
        Chưa đủ kết quả để xem thay đổi theo thời gian.
      </p>
    );
  }
  return (
    <section className="profile-trend" aria-label="Kết quả các bài đánh giá">
      <h4>Biểu đồ kết quả qua các bài đánh giá</h4>
      <p className="profile-muted">
        Số câu đúng trong từng bài, không phải điểm thành thạo.
      </p>
      <ol className="profile-trend-list">
        {[...points].reverse().map((item, index) => {
          const correct = item.correctCount ?? 0;
          const total = item.totalCount ?? 1;
          const percent = ratioPercent(correct, total);
          const tone =
            percent >= 80
              ? "is-mastered"
              : percent >= 60
                ? "is-nearly"
                : "is-developing";
          return (
            <li key={`${item.completedAt}-${index}`}>
              <div className="profile-trend-meta">
                <span>
                  Lần {index + 1} · {formatDate(item.completedAt)}
                </span>
                <strong>{formatScore(item.correctCount, item.totalCount)}</strong>
              </div>
              <div
                className="profile-bar-track is-large"
                role="progressbar"
                aria-label={`Bài ngày ${formatDate(item.completedAt)}`}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={correct}
              >
                <div
                  className={`profile-bar-fill ${tone}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function StudentProfileLayout() {
  return (
    <section className="profile-shell">
      <nav className="profile-nav" aria-label="Hồ sơ của em">
        <h1>Hồ sơ của em</h1>
        <div className="profile-nav-links">
          <NavLink to="/student/profile/info">
            <UserRound aria-hidden="true" size={18} />
            <span>Thông tin cá nhân</span>
          </NavLink>
          <NavLink to="/student/profile/results">
            <ClipboardList aria-hidden="true" size={18} />
            <span>Kết quả bài làm</span>
          </NavLink>
          <NavLink to="/student/profile/progress">
            <BarChart3 aria-hidden="true" size={18} />
            <span>Tiến độ học tập</span>
          </NavLink>
        </div>
      </nav>
      <div className="profile-content">
        <Outlet />
      </div>
    </section>
  );
}

export function StudentPersonalInfoPage() {
  const { profile } = useAuth();
  const query = useQuery({
    queryKey: ["student-profile", profile?.id, "account"],
    queryFn: studentProfileApi.account,
    enabled: real && Boolean(profile?.id),
  });

  return (
    <article className="profile-section">
      <header className="profile-header">
        <h2>Thông tin cá nhân</h2>
        <p className="profile-muted">
          Thông tin tài khoản học tập hiện tại của em trên Catemy.
        </p>
      </header>
      {real && query.isLoading ? (
        <p role="status">Đang tải thông tin…</p>
      ) : real && query.isError ? (
        <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="profile-person-card">
            <span className="profile-person-icon" aria-hidden="true">
              <UserRound size={34} />
            </span>
            <div className="profile-person-copy">
              <strong>
                {query.data?.fullName || profile?.username || "Chưa có thông tin"}
              </strong>
              <span className="profile-badge is-role">Tài khoản học sinh</span>
            </div>
          </div>
          {(() => {
            const classrooms = query.data?.classrooms ?? [];
            if (classrooms.length > 1) {
              return (
                <section
                  className="profile-classroom-section"
                  aria-label="Danh sách lớp học và giáo viên"
                >
                  <div className="profile-classroom-header">
                    <h3>
                      <GraduationCap aria-hidden="true" size={18} />
                      Lớp học &amp; Giáo viên
                    </h3>
                    <span className="profile-badge is-role">
                      {classrooms.length} lớp
                    </span>
                  </div>
                  <ul className="profile-classroom-list">
                    {classrooms.map((item, idx) => (
                      <li
                        key={`${item.classroomName}-${idx}`}
                        className="profile-classroom-row"
                      >
                        <div className="profile-classroom-cell">
                          <span className="profile-classroom-label">
                            <GraduationCap aria-hidden="true" size={15} />
                            Lớp
                          </span>
                          <strong>{item.classroomName}</strong>
                        </div>
                        <div className="profile-classroom-cell">
                          <span className="profile-classroom-label">
                            <UserRound aria-hidden="true" size={15} />
                            Giáo viên
                          </span>
                          <strong>
                            {item.teacherName || "Chưa có thông tin"}
                          </strong>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            }
            const single = classrooms[0];
            const classroomText =
              single?.classroomName ||
              query.data?.classroom ||
              query.data?.gradeName ||
              "Chưa có thông tin";
            const teacherText =
              single?.teacherName ||
              query.data?.teacherName ||
              "Chưa có thông tin";
            return (
              <dl className="profile-info-grid">
                <div className="profile-info-item">
                  <dt>
                    <GraduationCap aria-hidden="true" size={18} />
                    Lớp
                  </dt>
                  <dd>Lớp: {classroomText}</dd>
                </div>
                <div className="profile-info-item">
                  <dt>
                    <UserRound aria-hidden="true" size={18} />
                    Giáo viên
                  </dt>
                  <dd>Giáo viên: {teacherText}</dd>
                </div>
              </dl>
            );
          })()}
        </>
      )}
    </article>
  );
}

function ActivityDetail({
  activity,
  resolvedGrade,
  resolvedSubject,
  resolvedTopic,
  onClose,
}: {
  activity: Activity;
  resolvedGrade?: string | null;
  resolvedSubject?: string | null;
  resolvedTopic?: string | null;
  onClose: () => void;
}) {
  const { profile } = useAuth();
  const detailRef = useRef<HTMLDivElement>(null);
  const query = useQuery<PracticeDetail | AssessmentDetail>({
    queryKey: ["student-profile", profile?.id, "detail", activity.kind, activity.id],
    queryFn: () =>
      activity.kind === "PRACTICE"
        ? studentProfileApi.practice(activity.id)
        : studentProfileApi.assessment(activity.id),
    enabled: real && Boolean(profile?.id),
  });

  useEffect(() => {
    detailRef.current?.focus();
  }, [activity.kind, activity.id]);

  const gradeSubject = formatCurriculumPath([
    query.data?.gradeName ?? resolvedGrade,
    query.data?.subjectName ?? resolvedSubject,
  ]);
  const topicText = query.data?.topicName ?? resolvedTopic;

  return (
    <aside
      ref={detailRef}
      tabIndex={-1}
      className="profile-detail"
      aria-label="Chi tiết bài làm"
    >
      <div className="profile-detail-header">
        <span
          className={`profile-badge ${activity.kind === "PRACTICE" ? "is-practice" : "is-assessment"}`}
        >
          {activity.kind === "PRACTICE" ? "Luyện tập" : "Đánh giá"}
        </span>
        <button
          type="button"
          className="profile-detail-close"
          aria-label="Đóng chi tiết bài làm"
          onClick={onClose}
        >
          <X aria-hidden="true" size={18} />
          Đóng
        </button>
      </div>
      {query.isLoading ? (
        <p role="status">Đang tải bài làm…</p>
      ) : query.isError || !query.data ? (
        <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="profile-detail-body">
          {gradeSubject || topicText ? (
            <div className="profile-context-tags">
              {gradeSubject ? (
                <span className="profile-context-pill is-grade">
                  <GraduationCap aria-hidden="true" size={14} />
                  {gradeSubject}
                </span>
              ) : null}
              {topicText ? (
                <span className="profile-context-pill is-topic">
                  <Layers aria-hidden="true" size={14} />
                  {topicText}
                </span>
              ) : null}
            </div>
          ) : null}
          <h3>{query.data.title}</h3>
          {query.data.lessonTitle ? (
            <p className="profile-detail-lesson">
              <strong>Bài học:</strong> {query.data.lessonTitle}
            </p>
          ) : null}
          {"answerText" in query.data ? (
            <>
              {query.data.instruction ? (
                <p className="profile-detail-instruction">
                  {query.data.instruction}
                </p>
              ) : null}
              {(query.data.attemptCount ?? 1) > 1 ? (
                <div className="profile-practice-summary">
                  <span className="profile-badge is-practice">
                    Đã làm {query.data.attemptCount} lượt
                  </span>
                  <ScoreMeterBar
                    correct={query.data.correctAttemptCount ?? 0}
                    total={query.data.attemptCount ?? 1}
                    label="Số lượt đúng"
                  />
                </div>
              ) : null}
              <p className="profile-detail-answer">
                <strong>Em đã trả lời:</strong> {query.data.answerText}
              </p>
              <p>
                <strong>Kết quả:</strong>{" "}
                {query.data.correct === null
                  ? "Chưa có kết quả"
                  : query.data.correct
                    ? "Đúng"
                    : "Chưa đúng"}
              </p>
              <p>Đã dùng {query.data.hintCount} gợi ý</p>
              {query.data.attempts && query.data.attempts.length > 1 ? (
                <section
                  className="profile-attempt-timeline"
                  aria-label="Lịch sử các lần làm câu này"
                >
                  <h4>
                    Diễn biến các lần làm ({query.data.attemptCount ?? query.data.attempts.length} lượt)
                  </h4>
                  {(() => {
                    const ordered = [...query.data.attempts].reverse();
                    const hadEarlierIncorrect = ordered
                      .slice(0, -1)
                      .some((attempt) => attempt.correct === false);
                    const latestIsCorrect = ordered[ordered.length - 1]?.correct === true;
                    return (
                      <>
                        {hadEarlierIncorrect && latestIsCorrect ? (
                          <p className="profile-progress-note" role="status">
                            <Sparkles aria-hidden="true" size={15} />
                            Em đã tiến bộ và làm đúng sau khi luyện lại!
                          </p>
                        ) : null}
                        <ol className="profile-attempt-list">
                          {ordered.map((attempt, index) => (
                            <li
                              key={`${attempt.id}-${index}`}
                              className={`profile-attempt-row ${attempt.correct === true ? "is-correct" : attempt.correct === false ? "is-review" : ""}`}
                            >
                              <div className="profile-item-top">
                                <strong>Lần {index + 1}</strong>
                                <span
                                  className={`profile-result-chip ${attempt.correct === true ? "is-correct" : attempt.correct === false ? "is-review" : ""}`}
                                >
                                  {attempt.correct === true
                                    ? "Đúng"
                                    : attempt.correct === false
                                      ? "Chưa đúng"
                                      : "Chưa có kết quả"}
                                </span>
                              </div>
                              <span className="profile-attempt-answer">
                                Trả lời: {attempt.answerText}
                              </span>
                              <span className="profile-item-meta">
                                {attempt.hintCount} gợi ý · {formatDate(attempt.completedAt)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </>
                    );
                  })()}
                </section>
              ) : null}
            </>
          ) : (
            <>
              <p className="profile-detail-context">
                <strong>Kỹ năng:</strong> {query.data.skillName}
              </p>
              <p className="profile-detail-score">
                {formatScore(query.data.correctCount, query.data.totalCount)}
              </p>
              <ScoreMeterBar
                correct={query.data.correctCount}
                total={query.data.totalCount}
                label="Số câu đúng"
              />
              {query.data.snapshotAvailable ? (
                <p>
                  Kết quả ghi nhận: {masteryDisplay(query.data.recordedMastery)}
                </p>
              ) : (
                <p className="profile-notice-inline">
                  Bài làm cũ có thông tin giới hạn.
                </p>
              )}
              <p className="profile-muted">
                Chi tiết đáp án chưa được công bố.
              </p>
            </>
          )}
          <p className="profile-detail-time">
            <Clock3 aria-hidden="true" size={15} />
            {formatDate(query.data.completedAt)}
          </p>
        </div>
      )}
    </aside>
  );
}

export function StudentResultsPage() {
  const [filter, setFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [topicFilter, setTopicFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Activity | null>(null);
  const { profile } = useAuth();

  const skillsQuery = useQuery({
    queryKey: ["student-profile", profile?.id, "skills"],
    queryFn: studentProfileApi.skills,
    enabled: real && Boolean(profile?.id),
  });

  const skillsByCode = useMemo(() => {
    const map = new Map<string, Skill>();
    for (const skill of skillsQuery.data ?? []) {
      map.set(skill.skillCode, skill);
      map.set(skill.lessonCode, skill);
    }
    return map;
  }, [skillsQuery.data]);

  const grades = useMemo(() => {
    const map = new Map<number, string>();
    for (const skill of skillsQuery.data ?? []) {
      const num = skill.gradeNumber ?? 1;
      map.set(num, gradeLabel(skill) ?? `Lớp ${num}`);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [skillsQuery.data]);

  const subjectsForGrade = useMemo(() => {
    const map = new Map<string, string>();
    for (const skill of skillsQuery.data ?? []) {
      if (gradeFilter && String(skill.gradeNumber ?? 1) !== gradeFilter) continue;
      const code = skill.subjectCode || "MATH";
      map.set(code, skill.subjectName || "Toán");
    }
    return [...map.entries()];
  }, [skillsQuery.data, gradeFilter]);

  const topicsForScope = useMemo(() => {
    const map = new Map<string, string>();
    for (const skill of skillsQuery.data ?? []) {
      if (gradeFilter && String(skill.gradeNumber ?? 1) !== gradeFilter) continue;
      if (subjectFilter && (skill.subjectCode || "MATH") !== subjectFilter) continue;
      map.set(skill.topicCode, skill.topicName);
    }
    return [...map.entries()];
  }, [skillsQuery.data, gradeFilter, subjectFilter]);

  const lessonsForScope = useMemo(() => {
    return (skillsQuery.data ?? []).filter((skill) => {
      if (gradeFilter && String(skill.gradeNumber ?? 1) !== gradeFilter) return false;
      if (subjectFilter && (skill.subjectCode || "MATH") !== subjectFilter) return false;
      if (topicFilter && skill.topicCode !== topicFilter) return false;
      return true;
    });
  }, [skillsQuery.data, gradeFilter, subjectFilter, topicFilter]);

  const hasExtraFilters = Boolean(
    gradeFilter || subjectFilter || topicFilter || skillFilter,
  );
  const parsedGrade = gradeFilter ? Number(gradeFilter) : undefined;

  const query = useQuery({
    queryKey: [
      "student-profile",
      profile?.id,
      "history",
      filter,
      gradeFilter,
      subjectFilter,
      topicFilter,
      skillFilter,
      page,
    ],
    queryFn: () =>
      hasExtraFilters
        ? studentProfileApi.history(filter, page, {
            grade: parsedGrade,
            subject: subjectFilter || undefined,
            topic: topicFilter || undefined,
            skill: skillFilter || undefined,
          })
        : studentProfileApi.history(filter, page),
    enabled: real && Boolean(profile?.id),
  });

  const activeGradeLabel = gradeFilter
    ? grades.find(([num]) => String(num) === gradeFilter)?.[1] ?? `Lớp ${gradeFilter}`
    : grades.length === 1
      ? grades[0][1]
      : "Tất cả khối lớp";
  const activeSubjectLabel = subjectFilter
    ? subjectsForGrade.find(([code]) => code === subjectFilter)?.[1] ?? subjectFilter
    : subjectsForGrade.length === 1
      ? subjectsForGrade[0][1]
      : "Tất cả môn học";
  const resultsScopeSummary = formatCurriculumPath([
    activeGradeLabel,
    activeSubjectLabel,
    topicFilter
      ? topicsForScope.find(([code]) => code === topicFilter)?.[1]
      : undefined,
  ]);

  function resolveActivityContext(item: Activity) {
    const matched =
      (item.skillCode ? skillsByCode.get(item.skillCode) : undefined) ??
      (item.lessonCode ? skillsByCode.get(item.lessonCode) : undefined);
    const gradeName = item.gradeName ?? (matched ? gradeLabel(matched) : null);
    const subjectName = item.subjectName ?? matched?.subjectName ?? null;
    const topicName = item.topicName ?? matched?.topicName ?? null;
    return { gradeName, subjectName, topicName };
  }

  function resetFilters() {
    setFilter("ALL");
    setGradeFilter("");
    setSubjectFilter("");
    setTopicFilter("");
    setSkillFilter("");
    setPage(0);
    setSelected(null);
  }

  const selectedContext = selected ? resolveActivityContext(selected) : null;

  return (
    <article className="profile-section">
      <header className="profile-header">
        <h2>Kết quả bài làm</h2>
        <p className="profile-muted">
          Xem lại các bài luyện tập và đánh giá theo khối lớp, môn học, chủ đề và bài học. Mới nhất hiển thị trước.
        </p>
      </header>
      {!real ? (
        <NoRealData />
      ) : (
        <>
          <div className="profile-scope-bar">
            <div className="profile-scope-pill">
              <GraduationCap aria-hidden="true" size={18} />
              <span>Phạm vi đang xem: {resultsScopeSummary || "Chương trình học"}</span>
            </div>
            <div className="profile-filters">
              <label className="profile-filter-field">
                <span>Chọn bài</span>
                <select
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value);
                    setPage(0);
                    setSelected(null);
                  }}
                >
                  <option value="ALL">Tất cả</option>
                  <option value="PRACTICE">Luyện tập</option>
                  <option value="ASSESSMENT">Đánh giá</option>
                </select>
              </label>
              {grades.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Khối lớp</span>
                  <select
                    value={gradeFilter}
                    onChange={(event) => {
                      setGradeFilter(event.target.value);
                      setSubjectFilter("");
                      setTopicFilter("");
                      setSkillFilter("");
                      setPage(0);
                      setSelected(null);
                    }}
                  >
                    <option value="">Tất cả khối lớp</option>
                    {grades.map(([number, name]) => (
                      <option key={number} value={String(number)}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {subjectsForGrade.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Môn học</span>
                  <select
                    value={subjectFilter}
                    onChange={(event) => {
                      setSubjectFilter(event.target.value);
                      setTopicFilter("");
                      setSkillFilter("");
                      setPage(0);
                      setSelected(null);
                    }}
                  >
                    <option value="">Tất cả môn học</option>
                    {subjectsForGrade.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {topicsForScope.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Chủ đề</span>
                  <select
                    value={topicFilter}
                    onChange={(event) => {
                      setTopicFilter(event.target.value);
                      setSkillFilter("");
                      setPage(0);
                      setSelected(null);
                    }}
                  >
                    <option value="">Tất cả chủ đề</option>
                    {topicsForScope.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {lessonsForScope.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Bài học</span>
                  <select
                    value={skillFilter}
                    onChange={(event) => {
                      setSkillFilter(event.target.value);
                      setPage(0);
                      setSelected(null);
                    }}
                  >
                    <option value="">Tất cả bài học</option>
                    {lessonsForScope.map((skill) => (
                      <option key={skill.skillCode} value={skill.skillCode}>
                        {skill.lessonTitle}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {filter !== "ALL" || hasExtraFilters ? (
                <button
                  type="button"
                  className="button secondary profile-filter-reset"
                  onClick={resetFilters}
                >
                  <RotateCcw aria-hidden="true" size={16} />
                  Xóa bộ lọc
                </button>
              ) : null}
            </div>
          </div>

          {query.isLoading ? (
            <p role="status">Đang tải kết quả…</p>
          ) : query.isError ? (
            <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
          ) : query.data?.items.length ? (
            <div className={`profile-results-layout ${selected ? "has-detail" : ""}`}>
              <div className="profile-results-main">
                <ul className="profile-list">
                  {query.data.items.map((item) => {
                    const isSelected =
                      selected?.kind === item.kind && selected?.id === item.id;
                    const ctx = resolveActivityContext(item);
                    const gradeSubject = formatCurriculumPath([
                      ctx.gradeName,
                      ctx.subjectName,
                    ]);
                    return (
                      <li key={`${item.kind}-${item.id}`}>
                        <button
                          type="button"
                          className={`profile-result-card ${item.kind === "ASSESSMENT" ? "is-assessment-card" : "is-practice-card"} ${isSelected ? "is-selected" : ""}`}
                          aria-pressed={isSelected}
                          onClick={() => setSelected(item)}
                        >
                          {gradeSubject || ctx.topicName ? (
                            <div className="profile-context-tags">
                              {gradeSubject ? (
                                <span className="profile-context-pill is-grade">
                                  <GraduationCap aria-hidden="true" size={14} />
                                  {gradeSubject}
                                </span>
                              ) : null}
                              {ctx.topicName ? (
                                <span className="profile-context-pill is-topic">
                                  <Layers aria-hidden="true" size={14} />
                                  {ctx.topicName}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          <div className="profile-item-top">
                            <strong>{item.lessonTitle ?? item.title}</strong>
                            <span
                              className={`profile-badge ${item.kind === "PRACTICE" ? "is-practice" : "is-assessment"}`}
                            >
                              {item.kind === "PRACTICE" ? "Luyện tập" : "Đánh giá"}
                            </span>
                          </div>
                          {item.lessonTitle && item.title !== item.lessonTitle ? (
                            <span className="profile-item-subtitle">
                              {item.title}
                            </span>
                          ) : null}
                          {item.kind === "ASSESSMENT" ? (
                            <ScoreMeterBar
                              correct={item.correctCount}
                              total={item.totalCount}
                            />
                          ) : (item.attemptCount ?? 0) > 1 ? (
                            <ScoreMeterBar
                              correct={item.correctAttemptCount ?? 0}
                              total={item.attemptCount ?? 1}
                              label={`Đã làm ${item.attemptCount} lượt · Đúng`}
                            />
                          ) : null}
                          <div className="profile-item-bottom">
                            <span className="profile-item-meta">
                              {item.kind === "PRACTICE"
                                ? `Luyện tập${(item.attemptCount ?? 0) > 1 ? ` · ${item.attemptCount} lượt` : ""}`
                                : "Đánh giá"}{" "}
                              · Đã hoàn thành · {formatDate(item.completedAt)}
                            </span>
                            {item.kind === "ASSESSMENT" ? (
                              <span className="profile-result-chip is-assessment">
                                <ClipboardCheck aria-hidden="true" size={15} />
                                {formatScore(item.correctCount, item.totalCount)}
                              </span>
                            ) : (
                              <span
                                className={`profile-result-chip ${item.correct === true ? "is-correct" : item.correct === false ? "is-review" : ""}`}
                              >
                                {item.correct === true ? (
                                  <CheckCircle2 aria-hidden="true" size={15} />
                                ) : item.correct === false ? (
                                  <CircleAlert aria-hidden="true" size={15} />
                                ) : null}
                                {item.correct === null
                                  ? "Chưa có kết quả"
                                  : item.correct
                                    ? "Đúng"
                                    : "Chưa đúng"}
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <Pages
                  page={page}
                  hasMore={query.data.hasMore}
                  setPage={(next) => {
                    setPage(next);
                    setSelected(null);
                  }}
                />
              </div>
              {selected ? (
                <ActivityDetail
                  activity={selected}
                  resolvedGrade={selectedContext?.gradeName}
                  resolvedSubject={selectedContext?.subjectName}
                  resolvedTopic={selectedContext?.topicName}
                  onClose={() => setSelected(null)}
                />
              ) : null}
            </div>
          ) : (
            <div className="profile-empty">
              <ClipboardList aria-hidden="true" size={32} />
              <p>
                {filter !== "ALL" || hasExtraFilters
                  ? "Không có bài làm nào khớp bộ lọc đã chọn."
                  : "Em chưa có bài làm hoàn thành."}
              </p>
              {filter !== "ALL" || hasExtraFilters ? (
                <button
                  type="button"
                  className="button secondary"
                  onClick={resetFilters}
                >
                  Xem tất cả bài làm
                </button>
              ) : (
                <Link className="button" to="/student/grades">
                  Bắt đầu học bài
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

export function StudentProgressPage() {
  const { profile } = useAuth();
  const [selectedGradeKey, setSelectedGradeKey] = useState("");
  const [selectedSubjectCode, setSelectedSubjectCode] = useState("");
  const [selectedTopicCode, setSelectedTopicCode] = useState("");
  const [collapsedTopics, setCollapsedTopics] = useState<Set<string>>(() => new Set());

  const query = useQuery({
    queryKey: ["student-profile", profile?.id, "skills"],
    queryFn: studentProfileApi.skills,
    enabled: real && Boolean(profile?.id),
  });

  const allSkills = useMemo(() => query.data ?? [], [query.data]);

  const gradeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const skill of allSkills) {
      const key = String(skill.gradeNumber ?? "1");
      map.set(key, gradeLabel(skill) ?? "Lớp 1");
    }
    return [...map.entries()];
  }, [allSkills]);

  const activeGradeKey =
    selectedGradeKey && gradeOptions.some(([key]) => key === selectedGradeKey)
      ? selectedGradeKey
      : gradeOptions[0]?.[0] ?? "";

  const skillsInGrade = useMemo(
    () =>
      allSkills.filter(
        (skill) =>
          !activeGradeKey || String(skill.gradeNumber ?? "1") === activeGradeKey,
      ),
    [allSkills, activeGradeKey],
  );

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const skill of skillsInGrade) {
      const code = skill.subjectCode || "MATH";
      map.set(code, skill.subjectName || "Toán");
    }
    return [...map.entries()];
  }, [skillsInGrade]);

  const activeSubjectCode =
    selectedSubjectCode &&
    subjectOptions.some(([code]) => code === selectedSubjectCode)
      ? selectedSubjectCode
      : subjectOptions[0]?.[0] ?? "";

  const scopedSkills = useMemo(
    () =>
      skillsInGrade.filter(
        (skill) =>
          !activeSubjectCode ||
          (skill.subjectCode || "MATH") === activeSubjectCode,
      ),
    [skillsInGrade, activeSubjectCode],
  );

  const topicGroups = useMemo(() => {
    const map = new Map<
      string,
      { topicCode: string; topicName: string; skills: Skill[] }
    >();
    for (const skill of scopedSkills) {
      const existing = map.get(skill.topicCode);
      if (existing) {
        existing.skills.push(skill);
      } else {
        map.set(skill.topicCode, {
          topicCode: skill.topicCode,
          topicName: skill.topicName,
          skills: [skill],
        });
      }
    }
    return [...map.values()];
  }, [scopedSkills]);

  const visibleTopicGroups = useMemo(
    () =>
      selectedTopicCode
        ? topicGroups.filter((group) => group.topicCode === selectedTopicCode)
        : topicGroups,
    [topicGroups, selectedTopicCode],
  );

  const activeGradeName =
    gradeOptions.find(([key]) => key === activeGradeKey)?.[1] ?? "Lớp 1";
  const activeSubjectName =
    subjectOptions.find(([code]) => code === activeSubjectCode)?.[1] ?? "Toán";
  const scopeLabel = `${activeGradeName} · ${activeSubjectName}`;

  function toggleTopic(topicCode: string) {
    setCollapsedTopics((current) => {
      const next = new Set(current);
      if (next.has(topicCode)) next.delete(topicCode);
      else next.add(topicCode);
      return next;
    });
  }

  return (
    <article className="profile-section">
      <header className="profile-header">
        <h2>Tiến độ học tập</h2>
        <p className="profile-muted">
          Theo dõi tiến độ trực quan theo từng khối lớp, môn học, chủ đề và kỹ năng.
        </p>
      </header>
      {!real ? (
        <NoRealData />
      ) : query.isLoading ? (
        <p role="status">Đang tải tiến độ…</p>
      ) : query.isError ? (
        <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="profile-scope-bar">
            <div className="profile-scope-pill">
              <GraduationCap aria-hidden="true" size={18} />
              <span>Phạm vi đang xem: {scopeLabel}</span>
            </div>
            <div className="profile-filters">
              {gradeOptions.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Khối lớp</span>
                  <select
                    value={activeGradeKey}
                    onChange={(event) => {
                      setSelectedGradeKey(event.target.value);
                      setSelectedSubjectCode("");
                      setSelectedTopicCode("");
                    }}
                  >
                    {gradeOptions.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {subjectOptions.length > 0 ? (
                <label className="profile-filter-field">
                  <span>Môn học</span>
                  <select
                    value={activeSubjectCode}
                    onChange={(event) => {
                      setSelectedSubjectCode(event.target.value);
                      setSelectedTopicCode("");
                    }}
                  >
                    {subjectOptions.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {topicGroups.length > 1 ? (
                <label className="profile-filter-field">
                  <span>Chủ đề</span>
                  <select
                    value={selectedTopicCode}
                    onChange={(event) => setSelectedTopicCode(event.target.value)}
                  >
                    <option value="">Tất cả chủ đề ({topicGroups.length})</option>
                    {topicGroups.map((group) => (
                      <option key={group.topicCode} value={group.topicCode}>
                        {group.topicName}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          </div>

          <ProgressOverviewCharts skills={scopedSkills} scopeLabel={scopeLabel} />

          <div className="profile-stats">
            <div className="profile-stat-card is-highlight">
              <strong>{scopedSkills.length}</strong>
              <span>Kỹ năng ({scopeLabel})</span>
            </div>
            <div className="profile-stat-card is-accent">
              <strong>
                {scopedSkills.filter((skill) => skill.hasSnapshotHistory).length}
              </strong>
              <span>Có kết quả đánh giá đã lưu</span>
            </div>
            <div className="profile-stat-card">
              <strong>—</strong>
              <span>Đã thành thạo chính thức</span>
            </div>
            <div className="profile-stat-card">
              <strong>—</strong>
              <span>Gần thành thạo chính thức</span>
            </div>
            <div className="profile-stat-card">
              <strong>—</strong>
              <span>Đang phát triển chính thức</span>
            </div>
            <div className="profile-stat-card">
              <strong>—</strong>
              <span>Chưa đủ dữ liệu chính thức</span>
            </div>
          </div>

          <div className="profile-notice" role="note">
            <Info aria-hidden="true" size={18} />
            <p>
              Chưa có thông tin phê duyệt mức thành thạo chính thức. Các mức bên dưới đang thử nghiệm.
            </p>
          </div>

          {!visibleTopicGroups.length ? (
            <div className="profile-empty">
              <BarChart3 aria-hidden="true" size={32} />
              <p>Chưa có tiến độ để hiển thị.</p>
            </div>
          ) : (
            visibleTopicGroups.map((group, groupIndex) => {
              const expanded =
                Boolean(selectedTopicCode) || !collapsedTopics.has(group.topicCode);
              const assessedCount = group.skills.filter(
                (skill) => skill.hasSnapshotHistory,
              ).length;
              const practicedCount = group.skills.filter(
                (skill) => skill.practiceCount > 0,
              ).length;
              const topicPercent = ratioPercent(assessedCount, group.skills.length);
              const panelId = `profile-topic-${group.topicCode}`;

              return (
                <section key={group.topicCode} className="profile-topic-card">
                  <button
                    type="button"
                    className="profile-topic-toggle"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    onClick={() => toggleTopic(group.topicCode)}
                  >
                    <span className="profile-topic-index" aria-hidden="true">
                      {groupIndex + 1}
                    </span>
                    <div className="profile-topic-heading">
                      <span className="profile-topic-eyebrow">
                        {scopeLabel} · Chủ đề {groupIndex + 1}
                      </span>
                      <h3>{group.topicName}</h3>
                      <span className="profile-item-meta">
                        {group.skills.length} bài học · {practicedCount} bài đã luyện · {assessedCount} bài có đánh giá
                      </span>
                      <div
                        className="profile-topic-bar"
                        aria-label={`Đã có đánh giá ${assessedCount} trên ${group.skills.length} bài trong chủ đề ${group.topicName}`}
                      >
                        <div className="profile-bar-track">
                          <div
                            className="profile-bar-fill is-mastered"
                            style={{ width: `${topicPercent}%` }}
                          />
                        </div>
                        <span>
                          {assessedCount}/{group.skills.length} đánh giá
                        </span>
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp aria-hidden="true" size={20} />
                    ) : (
                      <ChevronDown aria-hidden="true" size={20} />
                    )}
                  </button>
                  {expanded ? (
                    <ul id={panelId} className="profile-list profile-topic-list">
                      {group.skills.map((skill, skillIndex) => (
                        <li key={skill.skillCode}>
                          <Link
                            className={`profile-skill-card is-level-${(skill.recordedMastery ?? "none").toLowerCase()}`}
                            to={`/student/profile/progress/${skill.skillCode}`}
                          >
                            <div className="profile-item-top">
                              <span className="profile-lesson-label">
                                Bài {skillIndex + 1}: {skill.lessonTitle}
                              </span>
                              <span className={masteryBadgeClass(skill.recordedMastery)}>
                                <Award aria-hidden="true" size={14} />
                                {masteryDisplay(skill.recordedMastery)}
                              </span>
                            </div>
                            {skill.skillName !== skill.lessonTitle ? (
                              <strong className="profile-skill-subname">
                                Kỹ năng: {skill.skillName}
                              </strong>
                            ) : (
                              <strong>{skill.skillName}</strong>
                            )}
                            <SkillStageBar level={skill.recordedMastery} />
                            {skill.latestCompletedAt ? (
                              <ScoreMeterBar
                                correct={skill.latestCorrect}
                                total={skill.latestTotal}
                                label="Bài đánh giá gần nhất"
                              />
                            ) : null}
                            <div className="profile-item-bottom">
                              <span className="profile-item-meta">
                                {skill.practiceCount} bài luyện tập đã hoàn thành
                                {skill.inProgress ? " · Đang làm bài đánh giá" : ""}
                              </span>
                              {skill.inProgress ? (
                                <span className="profile-badge is-in-progress">
                                  <Sparkles aria-hidden="true" size={14} />
                                  Đang thực hiện
                                </span>
                              ) : null}
                            </div>
                            {skill.latestCompletedAt ? (
                              <span className="profile-item-meta">
                                Bài đánh giá gần nhất:{" "}
                                {formatScore(skill.latestCorrect, skill.latestTotal)}{" "}
                                · {formatDate(skill.latestCompletedAt)}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              );
            })
          )}
        </>
      )}
    </article>
  );
}

export function StudentSkillProgressPage() {
  const { code = "" } = useParams();
  const [page, setPage] = useState(0);
  const { profile } = useAuth();
  const skills = useQuery({
    queryKey: ["student-profile", profile?.id, "skills"],
    queryFn: studentProfileApi.skills,
    enabled: real && Boolean(profile?.id),
  });
  const history = useQuery({
    queryKey: ["student-profile", profile?.id, "skill-history", code, page],
    queryFn: () => studentProfileApi.skillHistory(code, page),
    enabled: real && Boolean(profile?.id) && Boolean(code),
  });
  const skill = skills.data?.find((item) => item.skillCode === code);

  const gradeSubject = skill
    ? formatCurriculumPath([gradeLabel(skill), skill.subjectName])
    : "";

  return (
    <article className="profile-section">
      <Link className="profile-back-link" to="/student/profile/progress">
        <ArrowLeft aria-hidden="true" size={18} />
        Quay lại tiến độ
      </Link>
      {!real ? (
        <NoRealData />
      ) : skills.isLoading ? (
        <p role="status">Đang tải kỹ năng…</p>
      ) : skills.isError ? (
        <ErrorMessage error={skills.error} onRetry={() => void skills.refetch()} />
      ) : !skill ? (
        <p>Không tìm thấy kỹ năng.</p>
      ) : (
        <>
          <div className="profile-skill-summary">
            <div className="profile-context-tags">
              {gradeSubject ? (
                <span className="profile-context-pill is-grade">
                  <GraduationCap aria-hidden="true" size={14} />
                  {gradeSubject}
                </span>
              ) : null}
              <span className="profile-context-pill is-topic">
                <Layers aria-hidden="true" size={14} />
                {skill.topicName}
              </span>
            </div>
            <div className="profile-item-top">
              <h2>{skill.skillName}</h2>
              <span className={masteryBadgeClass(skill.recordedMastery)}>
                <Award aria-hidden="true" size={15} />
                {masteryDisplay(skill.recordedMastery)}
              </span>
            </div>
            <p className="profile-detail-lesson">
              <strong>Bài học:</strong> {skill.lessonTitle}
            </p>
            <SkillStageBar level={skill.recordedMastery} />
            <p className="profile-muted">
              Đã hoàn thành {skill.practiceCount} bài luyện tập
              {skill.inProgress ? " · Có bài đánh giá đang làm" : ""}
            </p>
            <div className="learning-actions">
              <Link
                className="button"
                to={`/student/lessons/${lessonPath(skill.lessonCode)}/practice`}
              >
                <BookOpen aria-hidden="true" size={18} />
                Tiếp tục luyện tập
              </Link>
              <Link
                className="button secondary"
                to={`/student/lessons/${lessonPath(skill.lessonCode)}/assessment`}
              >
                <ClipboardCheck aria-hidden="true" size={18} />
                Làm bài đánh giá
              </Link>
              <Link
                className="button secondary"
                to={`/student/lessons/${lessonPath(skill.lessonCode)}`}
              >
                Xem bài học
              </Link>
            </div>
          </div>

          <section className="profile-history-section">
            <h3>Các bài đánh giá</h3>
            {history.isLoading ? (
              <p role="status">Đang tải lịch sử…</p>
            ) : history.isError ? (
              <ErrorMessage
                error={history.error}
                onRetry={() => void history.refetch()}
              />
            ) : history.data?.items.length ? (
              <>
                <ul className="profile-history-list">
                  {history.data.items.map((item, index) => (
                    <li
                      key={`${item.completedAt}-${index}`}
                      className="profile-history-item"
                    >
                      <div>
                        <strong>
                          {formatScore(item.correctCount, item.totalCount)}
                        </strong>
                        <span className="profile-item-meta">
                          {formatDate(item.completedAt)}
                        </span>
                      </div>
                      <span
                        className={
                          item.snapshotAvailable
                            ? masteryBadgeClass(item.recordedMastery)
                            : "profile-badge is-none"
                        }
                      >
                        {item.snapshotAvailable
                          ? masteryDisplay(item.recordedMastery)
                          : "Bài làm cũ có thông tin giới hạn"}
                      </span>
                    </li>
                  ))}
                </ul>
                <Pages
                  page={page}
                  hasMore={history.data.hasMore}
                  setPage={setPage}
                />
                <ScoreTrend items={history.data.items} />
              </>
            ) : (
              <p className="profile-muted">Chưa có bài đánh giá hoàn thành.</p>
            )}
          </section>
        </>
      )}
    </article>
  );
}
