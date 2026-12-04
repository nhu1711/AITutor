import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../../app/auth";
import { TeacherLayout } from "../../../components/layout/Layouts";
import { formatMasteryLabel } from "../../learning/domain/mastery";
import { teacherApi } from "../api/teacherApi";
import type {
  TeacherEvidenceGroup,
  TeacherEvidenceOccurrence,
  TeacherLearningSnapshot,
  TeacherRecommendation,
  TeacherStudentProgress,
} from "../../../types/teacher";
import "./teacherAnalytics.css";

const CONTEXT_LABELS: Record<string, string> = {
  PRACTICE: "Luyện tập",
  ASSESSMENT: "Đánh giá",
};

const RECOMMENDATION_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ duyệt",
  ACCEPTED: "Đã duyệt & giao",
  MODIFIED: "Đã chỉnh & giao",
  REJECTED: "Đã từ chối",
};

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
    .replaceAll("NOT_STARTED", "Chưa bắt đầu")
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
            {history.data?.evidencedErrors.length ? (
              <ul>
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

  return (
    <div className="teacher-profile-skill">
      <div className="teacher-profile-skill-head">
        <strong>{skill.skillName}</strong>
        <span
          className={`teacher-mastery-pill teacher-mastery-pill--${skill.masteryLevel.toLowerCase()}`}
        >
          {formatMastery(skill.masteryLevel)}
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
      <small>{formatExplanation(skill.explanation)}</small>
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
      className="teacher-evidence-student"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        {student.fullName} · {student.occurrences} lần quan sát từ {student.attemptCount} lượt làm
        riêng biệt
        {student.attemptCount < 2 ? " — quan sát đơn lẻ" : " — đạt ngưỡng nhóm lặp lại"}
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

function RecommendationCard({
  item,
  onReview,
  busy,
}: {
  item: TeacherRecommendation;
  onReview: (
    id: number,
    body: { decision: "ACCEPTED" | "MODIFIED" | "REJECTED"; exerciseId?: number; title?: string },
  ) => void;
  busy: boolean;
}) {
  const [exerciseId, setExerciseId] = useState(item.suggestedExerciseId);
  const [title, setTitle] = useState(`Ôn tập ${item.skillName}`);

  return (
    <article className="teacher-recommendation">
      <div className="teacher-recommendation-head">
        <strong>
          {item.studentName} · {item.skillName}
        </strong>
        <div className="teacher-recommendation-badges">
          <span
            className={`teacher-status-pill teacher-status-pill--${item.status.toLowerCase()}`}
          >
            {RECOMMENDATION_STATUS_LABELS[item.status] ?? item.status}
          </span>
          <span
            className={`teacher-mastery-pill teacher-mastery-pill--${item.masteryLevel.toLowerCase()}`}
          >
            {formatMastery(item.masteryLevel)}
          </span>
        </div>
      </div>
      <small>{item.evidenceAttemptCount} lượt làm có ghi nhận lỗi lặp lại</small>
      <p>{formatReason(item)}</p>
      <small>Quan sát gần nhất: {when(item.evidenceObservedAt)}</small>
      <label>
        Bài luyện tập đã duyệt
        <select
          value={exerciseId}
          onChange={(event) => setExerciseId(Number(event.target.value))}
          disabled={item.status !== "PENDING"}
        >
          {item.exerciseChoices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tiêu đề bài giao
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          disabled={item.status !== "PENDING"}
          maxLength={150}
        />
      </label>
      {item.status === "PENDING" ? (
        <div className="teacher-recommendation-actions">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => onReview(item.id, { decision: "ACCEPTED", title })}
          >
            Duyệt và giao
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onReview(item.id, { decision: "MODIFIED", exerciseId, title })}
          >
            Sửa nội dung và giao
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onReview(item.id, { decision: "REJECTED" })}
          >
            Từ chối
          </button>
        </div>
      ) : item.assignmentId ? (
        <small>Đã tạo bài giao #{item.assignmentId}</small>
      ) : null}
    </article>
  );
}

export function TeacherAnalyticsPage() {
  const { profile } = useAuth();
  const pendingApproval =
    Boolean(profile?.teacherApprovalStatus) && profile?.teacherApprovalStatus !== "APPROVED";
  const cache = useQueryClient();
  const [classroomId, setClassroomId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  const classes = useQuery({
    queryKey: ["teacher", "classes"],
    queryFn: teacherApi.classes,
    enabled: !pendingApproval,
  });

  useEffect(() => {
    if (classroomId === null && classes.data?.length) setClassroomId(classes.data[0].id);
  }, [classroomId, classes.data]);

  const progress = useQuery({
    queryKey: ["teacher", "class-progress", classroomId],
    queryFn: () => teacherApi.classProgress(classroomId ?? 0),
    enabled: !pendingApproval && classroomId !== null,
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
    }) => teacherApi.reviewRecommendation(id, body),
    onSuccess: async (result) => {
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

  const busy = refresh.isPending || review.isPending;

  return (
    <TeacherLayout>
      <div className="teacher-analytics">
        <header>
          <h1>Tiến độ và cá nhân hóa</h1>
          <p>
            Tổng hợp từ lượt luyện tập, bài đánh giá, mức độ thành thạo và lỗi lặp lại đã ghi nhận
            của học sinh.
          </p>
        </header>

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

            <section className="card teacher-panel">
              <label>
                Chọn lớp
                <select
                  value={classroomId ?? ""}
                  onChange={(event) => setClassroomId(Number(event.target.value))}
                >
                  {!classes.data?.length && <option value="">Chưa có lớp</option>}
                  {classes.data?.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            {classroomId !== null && (
              <>
                <section className="card teacher-panel">
                  <h2>Tiến độ lớp</h2>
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
                          <strong>{summary.totalStudents}</strong>
                          <span>Học sinh</span>
                        </div>
                        <div className="teacher-analytics-kpi">
                          <strong>
                            {summary.totalCompleted}/{summary.totalAssigned}
                          </strong>
                          <span>Bài giao đã hoàn thành</span>
                        </div>
                        <div className="teacher-analytics-kpi">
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
                              <th>Thành thạo</th>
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
                </section>

                <section className="card teacher-panel">
                  <h2>Nhóm lỗi thường gặp</h2>
                  <p>
                    Ngưỡng kỹ thuật tạm thời: cùng loại lỗi xuất hiện trong ít nhất 2 lượt làm khác
                    nhau. Một lỗi đơn lẻ không chứng minh khó khăn lặp lại.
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
                    <ul className="teacher-list">
                      {groups.data.map((group) => (
                        <li key={`${group.skillCode}-${group.errorCode}`}>
                          <div>
                            <strong>
                              {skillNames.get(group.skillCode) ?? "Kỹ năng"} · {group.errorName}
                            </strong>
                            <small>
                              {group.occurrences} lần quan sát · {group.affectedStudents} học sinh
                            </small>
                            <ul className="teacher-evidence-students">
                              {group.students.map((student) => (
                                <li key={student.studentId}>
                                  <EvidenceOccurrenceDetails
                                    classroomId={classroomId}
                                    group={group}
                                    student={student}
                                  />
                                </li>
                              ))}
                            </ul>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="card teacher-panel">
                  <div className="teacher-analytics-heading">
                    <h2>Đề xuất ôn tập có giải thích</h2>
                    <button
                      className="button"
                      type="button"
                      disabled={busy}
                      onClick={() => refresh.mutate()}
                    >
                      Cập nhật từ dữ liệu thật
                    </button>
                  </div>
                  <p>Giáo viên duyệt, chỉnh sửa hoặc từ chối; hệ thống không tự giao bài.</p>
                  {recommendations.isLoading ? (
                    <p>Đang tải…</p>
                  ) : recommendations.error ? (
                    <p role="alert">{errorMessage(recommendations.error)}</p>
                  ) : !recommendations.data?.length ? (
                    <p>Chưa có đề xuất. Bấm cập nhật để tìm các lỗi lặp lại mới.</p>
                  ) : (
                    <div className="teacher-recommendations">
                      {recommendations.data.map((item) => (
                        <RecommendationCard
                          key={item.id}
                          item={item}
                          busy={busy}
                          onReview={(id, body) => review.mutate({ id, body })}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>
    </TeacherLayout>
  );
}
