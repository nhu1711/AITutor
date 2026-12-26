import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import {
  CatemyAvatarSvg,
  CatemyExploreSvg,
  CatemyMiniCatSvg,
  type MiniCatVariant,
} from "../../../components/ui/CatemyMascot";
import { EmptyState, ErrorState, LoadingState } from "../../../components/ui/States";
import "../../learning/pages/studentHomeV4.css";
import "../../learning/pages/studentPracticeV4.css";
import "./studentAssignmentsV4.css";
import { LearningBreadcrumb } from "../../learning/pages/LearningPages";
import { ExerciseRenderer } from "../../learning/components/ExerciseRenderer";
import { ExerciseSessionFrame } from "../../learning/components/ExerciseSessionFrame";
import { CelebrationEffect } from "../../learning/components/CelebrationEffect";
import { celebrationConfig } from "../../learning/config/celebrationConfig";
import { formatMasteryLabel } from "../../learning/domain/mastery";
import { learningApi } from "../../learning/api/learningApi";
import { studentAssignmentApi } from "../api/studentAssignmentApi";
import {
  useAssignedPracticeExercises,
  useStudentAssignment,
  useStudentAssignments,
} from "../hooks/useStudentAssignments";
import type {
  AssignmentAvailability,
  StudentAssignment,
} from "../../../types/assignments";
import type {
  AssessmentResult,
  AssessmentSessionStart,
  ExerciseAnswer,
  PracticeProgress,
} from "../../../types/learning";
import "./studentAssignments.css";

type AssignmentFilter = "ALL" | "TODO" | "COMPLETED" | "UNAVAILABLE";

export function getAssignmentAvailability(
  assignment: StudentAssignment,
  now = new Date(),
): AssignmentAvailability {
  if (assignment.status === "COMPLETED") return "COMPLETED";
  if (assignment.availableFrom && now.getTime() < new Date(assignment.availableFrom).getTime()) {
    return "UPCOMING";
  }
  if (assignment.dueAt && now.getTime() >= new Date(assignment.dueAt).getTime()) {
    return "EXPIRED";
  }
  return assignment.status === "IN_PROGRESS" ? "IN_PROGRESS" : "ASSIGNED";
}

function isPastDue(assignment: StudentAssignment, now = new Date()) {
  return Boolean(assignment.dueAt && now.getTime() >= new Date(assignment.dueAt).getTime());
}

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

function availabilityLabel(state: AssignmentAvailability) {
  switch (state) {
    case "COMPLETED":
      return "Đã hoàn thành";
    case "IN_PROGRESS":
      return "Đang làm";
    case "UPCOMING":
      return "Sắp mở";
    case "EXPIRED":
      return "Đã hết hạn";
    default:
      return "Chưa làm";
  }
}

export function StudentAssignmentsPage() {
  const query = useStudentAssignments();
  const [filter, setFilter] = useState<AssignmentFilter>("ALL");

  const items = useMemo(() => {
    const now = new Date();
    return (query.data ?? []).map((assignment) => ({
      assignment,
      availability: getAssignmentAvailability(assignment, now),
      pastDue: isPastDue(assignment, now),
    }));
  }, [query.data]);

  const counts = useMemo(() => {
    let todo = 0;
    let inProgress = 0;
    let completed = 0;
    let unavailable = 0;
    for (const item of items) {
      if (item.availability === "COMPLETED") completed += 1;
      else if (item.availability === "IN_PROGRESS") {
        todo += 1;
        inProgress += 1;
      } else if (item.availability === "ASSIGNED") todo += 1;
      else unavailable += 1;
    }
    return { total: items.length, todo, inProgress, completed, unavailable };
  }, [items]);

  const filtered = useMemo(
    () =>
      items.filter(({ availability }) => {
        if (filter === "TODO") {
          return availability === "ASSIGNED" || availability === "IN_PROGRESS";
        }
        if (filter === "COMPLETED") return availability === "COMPLETED";
        if (filter === "UNAVAILABLE") {
          return availability === "UPCOMING" || availability === "EXPIRED";
        }
        return true;
      }),
    [filter, items],
  );

  const assignmentCats: MiniCatVariant[] = [
    "catemy",
    "orange",
    "pinkpatch",
    "yellow",
    "blue",
    "black",
  ];

  return (
    <div className="sav4-page student-assignments-page">
      <section className="sav4-hero-wrap">
        <div className="sav4-container">
          <div className="sav4-hero">
            <div className="sav4-hero-copy">
              <h1 className="sav4-hero-heading">
                <span className="shv4-sticker shv4-sticker--yellow">Bài</span>
                <span className="shv4-sticker shv4-sticker--sky">được giao</span>
              </h1>
              <div className="sav4-stats" aria-label="Tóm tắt bài được giao">
                <span className="sav4-stat-pill">
                  <strong>{counts.todo}</strong> Cần làm
                </span>
                <span className="sav4-stat-pill">
                  <strong>{counts.inProgress}</strong> Đang làm
                </span>
                <span className="sav4-stat-pill">
                  <strong>{counts.completed}</strong> Đã xong
                </span>
              </div>
            </div>
            <CatemyExploreSvg className="sav4-hero-cat" />
          </div>
        </div>
      </section>

      <section className="sav4-band" aria-label="Danh sách bài được giao">
        <div className="sav4-container">
          <div className="spv4-toolbar">
            <div className="spv4-segmented" role="group" aria-label="Lọc bài được giao">
              {(
                [
                  ["ALL", "Tất cả", counts.total],
                  ["TODO", "Cần làm", counts.todo],
                  ["COMPLETED", "Đã hoàn thành", counts.completed],
                  ["UNAVAILABLE", "Sắp mở / Hết hạn", counts.unavailable],
                ] as Array<[AssignmentFilter, string, number]>
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={`spv4-seg-btn ${filter === key ? "is-active" : ""}`}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  <span>{label}</span>
                  <span className="spv4-seg-count">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {query.isLoading ? (
            <LoadingState />
          ) : query.error ? (
            <div className="assignments-error-box">
              <ErrorState
                message={
                  query.error instanceof Error
                    ? query.error.message
                    : "Không thể tải danh sách bài được giao."
                }
              />
              <Button type="button" onClick={() => void query.refetch()}>
                Thử lại
              </Button>
            </div>
          ) : !filtered.length ? (
            <EmptyState
              message={
                items.length === 0
                  ? "Thầy cô chưa giao bài nào cho em."
                  : "Không có bài được giao nào trong mục này."
              }
            />
          ) : (
            <div className="sav4-grid">
              {filtered.map(({ assignment, availability, pastDue }, idx) => {
                const targetPath =
                  assignment.kind === "PRACTICE"
                    ? `/student/assignments/${assignment.id}/practice`
                    : `/student/assignments/${assignment.id}/assessment`;
                const canRetryPractice =
                  assignment.kind === "PRACTICE" &&
                  availability === "COMPLETED" &&
                  !pastDue;

                return (
                  <article
                    key={assignment.id}
                    className={`sav4-card sav4-card--${availability.toLowerCase()}`}
                  >
                    <div className="sav4-card-top">
                      <CatemyMiniCatSvg
                        variant={assignmentCats[idx % assignmentCats.length]}
                        className="sav4-card-cat"
                      />
                      <div className="sav4-card-badges">
                        <span
                          className={`sav4-pill ${
                            assignment.kind === "ASSESSMENT" ? "sav4-pill--assessment" : ""
                          }`}
                        >
                          {assignment.kind === "PRACTICE" ? (
                            <>
                              <Sparkles aria-hidden="true" size={14} /> {assignment.review ? "Ôn tập" : "Luyện tập"}
                            </>
                          ) : (
                            <>
                              <ClipboardCheck aria-hidden="true" size={14} /> Kiểm tra
                            </>
                          )}
                        </span>
                        <span className="sav4-pill sav4-pill--class">
                          {assignment.classroomName}
                        </span>
                        <span
                          className={`sav4-pill ${
                            availability === "COMPLETED"
                              ? "sav4-pill--done"
                              : availability === "IN_PROGRESS"
                                ? "sav4-pill--progress"
                                : availability === "UPCOMING" || availability === "EXPIRED"
                                  ? "sav4-pill--muted"
                                  : ""
                          }`}
                        >
                          {availabilityLabel(availability)}
                        </span>
                      </div>
                    </div>

                    <h2 className="sav4-card-title">{assignment.title}</h2>

                    <dl className="sav4-meta">
                      {assignment.kind === "PRACTICE" ? (
                        <div>
                          <dt>Số câu hỏi</dt>
                          <dd>{assignment.publicContentIds.length} câu</dd>
                        </div>
                      ) : null}
                      {assignment.availableFrom ? (
                        <div>
                          <dt>
                            <CalendarClock aria-hidden="true" size={14} /> Mở từ
                          </dt>
                          <dd>{formatDateTime(assignment.availableFrom)}</dd>
                        </div>
                      ) : null}
                      <div>
                        <dt>
                          <Clock3 aria-hidden="true" size={14} /> Hạn nộp
                        </dt>
                        <dd>{formatDateTime(assignment.dueAt)}</dd>
                      </div>
                      {assignment.completedAt ? (
                        <div>
                          <dt>
                            <CheckCircle2 aria-hidden="true" size={14} /> Hoàn thành
                          </dt>
                          <dd>{formatDateTime(assignment.completedAt)}</dd>
                        </div>
                      ) : null}
                    </dl>

                    <div className="sav4-actions">
                      {availability === "ASSIGNED" ? (
                        <Link className="shv4-btn shv4-btn--yellow shv4-btn--sm" to={targetPath}>
                          <Play aria-hidden="true" size={17} />
                          Bắt đầu làm
                        </Link>
                      ) : availability === "IN_PROGRESS" ? (
                        <Link className="shv4-btn shv4-btn--yellow shv4-btn--sm" to={targetPath}>
                          <Play aria-hidden="true" size={17} />
                          Tiếp tục làm
                        </Link>
                      ) : availability === "COMPLETED" ? (
                        <>
                          {canRetryPractice ? (
                            <Link className="shv4-btn shv4-btn--white shv4-btn--sm" to={targetPath}>
                              <RotateCcw aria-hidden="true" size={16} />
                              Ôn lại bài
                            </Link>
                          ) : null}
                          <Link
                            className="shv4-btn shv4-btn--yellow shv4-btn--sm"
                            to="/student/profile/results"
                          >
                            Xem kết quả
                          </Link>
                        </>
                      ) : availability === "UPCOMING" ? (
                        <Button type="button" disabled>
                          Chưa đến giờ mở
                        </Button>
                      ) : (
                        <Button type="button" disabled>
                          Đã hết hạn
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}

export function AssignedPracticePage() {
  const { assignmentId: rawId = "" } = useParams();
  const assignmentId = Number(rawId);
  const validId = Number.isInteger(assignmentId) && assignmentId > 0;
  const queryClient = useQueryClient();
  const detailQuery = useStudentAssignment(assignmentId);
  const assignment = detailQuery.data;
  const availability = assignment ? getAssignmentAvailability(assignment) : null;
  const canLoadExercises =
    validId &&
    assignment?.kind === "PRACTICE" &&
    availability !== "UPCOMING";
  const exercisesQuery = useAssignedPracticeExercises(assignmentId, canLoadExercises);

  const [index, setIndex] = useState(0);
  const [practiceRunId, setPracticeRunId] = useState<string>();
  const [practiceProgress, setPracticeProgress] = useState<PracticeProgress>();
  const [openError, setOpenError] = useState<string>();
  const [openRetry, setOpenRetry] = useState(0);
  const [practiceCompleteKey, setPracticeCompleteKey] = useState<string>();
  const [flaggedQuestionIndexes, setFlaggedQuestionIndexes] = useState<Set<number>>(
    () => new Set(),
  );
  const [completedExerciseIds, setCompletedExerciseIds] = useState<Set<string>>(
    () => new Set(),
  );
  const completedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setIndex(0);
    setPracticeRunId(undefined);
    setPracticeProgress(undefined);
    setOpenError(undefined);
    setPracticeCompleteKey(undefined);
    setFlaggedQuestionIndexes(new Set());
    completedRef.current = new Set();
    setCompletedExerciseIds(new Set());
  }, [assignmentId]);

  useEffect(() => {
    if (!exercisesQuery.data) return;
    const next = new Set(completedRef.current);
    for (const item of exercisesQuery.data) {
      if (item.completed) next.add(item.exerciseId);
    }
    completedRef.current = next;
    setCompletedExerciseIds(new Set(next));
  }, [exercisesQuery.data]);

  const currentItem = exercisesQuery.data?.[index];
  const pastDue = assignment ? isPastDue(assignment) : false;

  useEffect(() => {
    if (!currentItem || !validId || pastDue) return;
    let active = true;
    setPracticeRunId(undefined);
    setPracticeProgress(undefined);
    setOpenError(undefined);
    studentAssignmentApi
      .openPractice(assignmentId, currentItem.exerciseId)
      .then(({ run, progress }) => {
        if (active) {
          setPracticeRunId(run?.id);
          setPracticeProgress(progress);
        }
      })
      .catch((caught) => {
        if (active) {
          setOpenError(
            caught instanceof Error
              ? caught.message
              : "Không thể mở lượt làm bài được giao.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [assignmentId, currentItem, openRetry, pastDue, validId]);

  if (!validId) {
    return (
      <section className="learning-page">
        <ErrorState message="Mã bài được giao không hợp lệ." />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  if (detailQuery.isLoading) return <LoadingState />;
  if (detailQuery.error) {
    return (
      <section className="learning-page">
        <ErrorState
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Không thể tải bài được giao."
          }
        />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }
  if (!assignment) return <EmptyState message="Không tìm thấy bài được giao." />;

  if (assignment.kind !== "PRACTICE") {
    return (
      <section className="learning-page assignments-blocked">
        <h1>Đây là bài kiểm tra</h1>
        <p>Bài được giao này thuộc loại bài kiểm tra, hãy mở ở màn hình kiểm tra nhé.</p>
        <div className="learning-actions">
          <Link className="button" to={`/student/assignments/${assignment.id}/assessment`}>
            Mở bài kiểm tra
          </Link>
          <Link className="button secondary" to="/student/assignments">
            Về bài được giao
          </Link>
        </div>
      </section>
    );
  }

  if (availability === "UPCOMING") {
    return (
      <section className="learning-page assignments-blocked">
        <h1>{assignment.title}</h1>
        <p>Bài được giao này sẽ mở vào {formatDateTime(assignment.availableFrom)}.</p>
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  if (pastDue) {
    return (
      <section className="learning-page assignments-blocked">
        <h1>{assignment.title}</h1>
        <p>
          {assignment.status === "COMPLETED"
            ? "Em đã hoàn thành bài luyện tập này trước hạn."
            : `Bài luyện tập này đã hết hạn vào ${formatDateTime(assignment.dueAt)}.`}
        </p>
        <div className="learning-actions">
          <Link className="button" to="/student/profile/results">
            Xem kết quả bài làm
          </Link>
          <Link className="button secondary" to="/student/assignments">
            Về bài được giao
          </Link>
        </div>
      </section>
    );
  }

  if (exercisesQuery.isLoading) return <LoadingState />;
  if (exercisesQuery.error) {
    return (
      <section className="learning-page">
        <ErrorState
          message={
            exercisesQuery.error instanceof Error
              ? exercisesQuery.error.message
              : "Không thể tải danh sách câu hỏi."
          }
        />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  const exercises = exercisesQuery.data ?? [];
  if (!exercises.length || !currentItem) {
    return (
      <section className="learning-page">
        <EmptyState message="Bài luyện tập này chưa có câu hỏi khả dụng." />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  const allCompleted = completedExerciseIds.size >= exercises.length;

  function recordCompletion(exerciseId: string, attemptId: string) {
    void queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
    void queryClient.invalidateQueries({ queryKey: ["student-profile"] });
    if (completedRef.current.has(exerciseId)) return;
    completedRef.current.add(exerciseId);
    setCompletedExerciseIds(new Set(completedRef.current));
    if (completedRef.current.size === exercises.length) {
      setPracticeCompleteKey(attemptId);
    }
  }

  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[
          { label: "Trang chủ", to: "/student" },
          { label: "Bài được giao", to: "/student/assignments" },
          { label: assignment.title },
        ]}
      />

      <div className="assignment-session-banner">
        <div>
          <strong>{assignment.classroomName}</strong>
          {currentItem.lessonTitle ? (
            <span> · {currentItem.lessonTitle}</span>
          ) : null}
          {currentItem.skillCode ? (
            <span className="assignment-skill-tag">{currentItem.skillCode}</span>
          ) : null}
        </div>
        <div className="assignment-session-meta">
          <span>
            Đã làm: <strong>{completedExerciseIds.size}/{exercises.length}</strong> câu
          </span>
          {assignment.dueAt ? <span>Hạn: {formatDateTime(assignment.dueAt)}</span> : null}
        </div>
      </div>

      {allCompleted ? (
        <section className="assignment-complete-banner" role="status">
          <div>
            <CheckCircle2 aria-hidden="true" size={24} />
            <div>
              <strong>Em đã hoàn thành tất cả câu hỏi trong bài được giao!</strong>
              <p>Thầy cô đã có thể thấy trạng thái hoàn thành của em.</p>
            </div>
          </div>
          <div className="learning-actions">
            <Link className="button" to="/student/assignments">
              Về bài được giao
            </Link>
            <Link className="button secondary" to="/student/profile/results">
              Xem kết quả bài làm
            </Link>
          </div>
        </section>
      ) : null}

      <ExerciseSessionFrame
        mode="PRACTICE"
        title={assignment.title}
        current={index + 1}
        total={exercises.length}
        completedQuestionIndexes={
          new Set(
            exercises.flatMap((item, itemIndex) =>
              completedExerciseIds.has(item.exerciseId) ? [itemIndex] : [],
            ),
          )
        }
        flaggedQuestionIndexes={flaggedQuestionIndexes}
        onGoToQuestion={setIndex}
        onToggleCurrentFlag={() => {
          setFlaggedQuestionIndexes((current) => {
            const next = new Set(current);
            if (next.has(index)) next.delete(index);
            else next.add(index);
            return next;
          });
        }}
        navigation={
          <div className="learning-actions practice-nav">
            <Button
              className="secondary"
              disabled={index === 0}
              onClick={() => setIndex((current) => current - 1)}
              aria-label="Câu trước"
              title="Câu trước"
            >
              <ArrowLeft aria-hidden="true" size={20} />
            </Button>
            <Button
              disabled={index === exercises.length - 1}
              onClick={() => setIndex((current) => current + 1)}
              aria-label="Câu tiếp theo"
              title="Câu tiếp theo"
            >
              <ArrowRight aria-hidden="true" size={20} />
            </Button>
          </div>
        }
      >
        {openError ? (
          <div className="assignments-error-box">
            <ErrorState message={openError} />
            <Button type="button" onClick={() => setOpenRetry((count) => count + 1)}>
              Thử mở lại câu hỏi
            </Button>
          </div>
        ) : (
          <ExerciseRenderer
            exercise={currentItem.exercise}
            current={index + 1}
            total={exercises.length}
            showProgress={false}
            attemptId={practiceRunId}
            practiceProgress={practiceProgress}
            onGraded={(graded) =>
              recordCompletion(currentItem.exerciseId, graded.attemptId)
            }
            onRestart={async () => {
              const opened = await studentAssignmentApi.openPractice(
                assignmentId,
                currentItem.exerciseId,
              );
              setPracticeProgress(undefined);
              setPracticeRunId(opened.run.id);
            }}
          />
        )}
        <CelebrationEffect
          event={practiceCompleteKey ? "PRACTICE_COMPLETE" : null}
          eventKey={practiceCompleteKey}
          config={celebrationConfig}
        />
      </ExerciseSessionFrame>
    </section>
  );
}

export function AssignedAssessmentPage() {
  const { assignmentId: rawId = "" } = useParams();
  const assignmentId = Number(rawId);
  const validId = Number.isInteger(assignmentId) && assignmentId > 0;
  const queryClient = useQueryClient();
  const detailQuery = useStudentAssignment(assignmentId);
  const assignment = detailQuery.data;
  const availability = assignment ? getAssignmentAvailability(assignment) : null;

  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AssessmentResult>();
  const [error, setError] = useState<string>();
  const [isFinishing, setIsFinishing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [session, setSession] = useState<AssessmentSessionStart>();
  const [attemptIds, setAttemptIds] = useState<Record<string, string>>({});
  const [drafts, setDrafts] = useState<Record<string, ExerciseAnswer>>({});
  const [savedExerciseIds, setSavedExerciseIds] = useState<Set<string>>(() => new Set());
  const [flaggedQuestionIndexes, setFlaggedQuestionIndexes] = useState<Set<number>>(
    () => new Set(),
  );
  const startedKeyRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    startedKeyRef.current = undefined;
    setIndex(0);
    setResult(undefined);
    setError(undefined);
    setIsFinishing(false);
    setSession(undefined);
    setAttemptIds({});
    setDrafts({});
    setSavedExerciseIds(new Set());
    setFlaggedQuestionIndexes(new Set());
  }, [assignmentId]);

  const canStart =
    validId &&
    assignment?.kind === "ASSESSMENT" &&
    (availability === "ASSIGNED" || availability === "IN_PROGRESS");

  useEffect(() => {
    const startKey = canStart ? `${assignmentId}:${retryCount}` : undefined;
    if (!startKey || startedKeyRef.current === startKey) return;
    startedKeyRef.current = startKey;
    let active = true;
    setError(undefined);
    studentAssignmentApi
      .startAssessment(assignmentId)
      .then((startedSession) => {
        if (active) {
          setSession(startedSession);
          setSavedExerciseIds(new Set(startedSession.submittedExerciseIds));
        }
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Không thể bắt đầu bài kiểm tra được giao.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [assignmentId, canStart, retryCount]);

  const exercise = session?.exercises[index];

  useEffect(() => {
    if (!session || !exercise || attemptIds[exercise.id]) return;
    let active = true;
    learningApi
      .startAssessmentAttempt(session.id, exercise.id)
      .then((attempt) => {
        if (active) {
          setAttemptIds((current) => ({ ...current, [exercise.id]: attempt.id }));
          if (attempt.answer) {
            const answer = attempt.answer;
            setDrafts((current) => ({ ...current, [exercise.id]: answer }));
          }
        }
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Không thể mở câu hỏi kiểm tra.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [attemptIds, exercise, session]);

  if (!validId) {
    return (
      <section className="learning-page">
        <ErrorState message="Mã bài được giao không hợp lệ." />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  if (detailQuery.isLoading) return <LoadingState />;
  if (detailQuery.error) {
    return (
      <section className="learning-page">
        <ErrorState
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Không thể tải bài kiểm tra được giao."
          }
        />
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }
  if (!assignment) return <EmptyState message="Không tìm thấy bài được giao." />;

  if (assignment.kind !== "ASSESSMENT") {
    return (
      <section className="learning-page assignments-blocked">
        <h1>Đây là bài luyện tập</h1>
        <p>Bài được giao này thuộc loại luyện tập, hãy mở ở màn hình luyện tập nhé.</p>
        <div className="learning-actions">
          <Link className="button" to={`/student/assignments/${assignment.id}/practice`}>
            Mở bài luyện tập
          </Link>
          <Link className="button secondary" to="/student/assignments">
            Về bài được giao
          </Link>
        </div>
      </section>
    );
  }

  async function finish() {
    if (!session || isFinishing) return;
    setError(undefined);
    setIsFinishing(true);
    try {
      const completed = await learningApi.completeAssessmentSession(session.id);
      setResult(completed);
      void queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["student-profile"] });
      void queryClient.invalidateQueries({ queryKey: ["mastery"] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể nộp bài kiểm tra.");
    } finally {
      setIsFinishing(false);
    }
  }

  if (result) {
    return (
      <section className="learning-page">
        <CelebrationEffect
          event={result.mastery === "MASTERED" ? "MASTERED" : null}
          eventKey={
            result.mastery === "MASTERED"
              ? `${result.sessionId}-${result.mastery}-${result.correctCount}`
              : undefined
          }
          config={celebrationConfig}
        />
        <section className="assessment-result">
          <CheckCircle2 aria-hidden="true" size={46} />
          <h1>
            {result.mastery === "MASTERED"
              ? "Em đã làm rất tốt!"
              : "Em đã hoàn thành bài kiểm tra được giao"}
          </h1>
          <p>
            Em trả lời đúng {result.correctCount}/{result.total} câu.
          </p>
          <strong>Mức kỹ năng: {formatMasteryLabel(result.mastery)}</strong>
          <p>{result.recommendation}</p>
          <div className="learning-actions">
            <Link className="button" to="/student/assignments">
              Về bài được giao
            </Link>
            <Link className="button secondary" to="/student/profile/results">
              Xem kết quả bài làm
            </Link>
          </div>
        </section>
      </section>
    );
  }

  if (availability === "COMPLETED") {
    return (
      <section className="learning-page assignments-blocked">
        <CheckCircle2 aria-hidden="true" size={40} />
        <h1>{assignment.title}</h1>
        <p>
          Em đã hoàn thành bài kiểm tra này lúc {formatDateTime(assignment.completedAt)}.
        </p>
        <div className="learning-actions">
          <Link className="button" to="/student/profile/results">
            Xem kết quả bài làm
          </Link>
          <Link className="button secondary" to="/student/assignments">
            Về bài được giao
          </Link>
        </div>
      </section>
    );
  }

  if (availability === "UPCOMING" || availability === "EXPIRED") {
    return (
      <section className="learning-page assignments-blocked">
        <h1>{assignment.title}</h1>
        <p>
          {availability === "UPCOMING"
            ? `Bài kiểm tra sẽ mở vào ${formatDateTime(assignment.availableFrom)}.`
            : `Bài kiểm tra đã hết hạn vào ${formatDateTime(assignment.dueAt)}.`}
        </p>
        <Link className="button secondary" to="/student/assignments">
          Về bài được giao
        </Link>
      </section>
    );
  }

  const savedQuestionIndexes = session
    ? new Set(
        session.exercises.flatMap((item, itemIndex) =>
          savedExerciseIds.has(item.id) ? [itemIndex] : [],
        ),
      )
    : undefined;
  const remainingCount = session
    ? session.exercises.length - savedExerciseIds.size
    : 0;

  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[
          { label: "Trang chủ", to: "/student" },
          { label: "Bài được giao", to: "/student/assignments" },
          { label: assignment.title },
        ]}
      />
      <div className="assignment-session-banner">
        <div>
          <strong>{assignment.classroomName}</strong>
          <span> · Bài kiểm tra không có gợi ý</span>
        </div>
        <div className="assignment-session-meta">
          {assignment.dueAt ? <span>Hạn: {formatDateTime(assignment.dueAt)}</span> : null}
        </div>
      </div>

      {session && exercise ? (
        <ExerciseSessionFrame
          mode="ASSESSMENT"
          title={assignment.title}
          current={index + 1}
          total={session.exercises.length}
          savedQuestionIndexes={savedQuestionIndexes}
          flaggedQuestionIndexes={flaggedQuestionIndexes}
          onGoToQuestion={setIndex}
          onToggleCurrentFlag={() => {
            setFlaggedQuestionIndexes((current) => {
              const next = new Set(current);
              if (next.has(index)) next.delete(index);
              else next.add(index);
              return next;
            });
          }}
          navigation={
            <div className="learning-actions practice-nav">
              <Button
                className="secondary"
                disabled={index === 0}
                onClick={() => setIndex((current) => current - 1)}
                aria-label="Câu trước"
                title="Câu trước"
              >
                <ArrowLeft aria-hidden="true" size={20} />
              </Button>
              {index < session.exercises.length - 1 ? (
                <Button
                  onClick={() => setIndex((current) => current + 1)}
                  disabled={!savedExerciseIds.has(exercise.id)}
                  aria-label="Câu tiếp theo"
                  title="Câu tiếp theo"
                >
                  <ArrowRight aria-hidden="true" size={20} />
                </Button>
              ) : (
                <Button onClick={finish} disabled={remainingCount > 0 || isFinishing}>
                  {isFinishing ? "Đang nộp bài..." : "Nộp bài"}
                </Button>
              )}
              {index === session.exercises.length - 1 && remainingCount > 0 ? (
                <p className="assessment-submit-hint" role="status">
                  Còn {remainingCount} câu chưa lưu. Em hãy lưu hết các câu rồi nộp bài nhé.
                </p>
              ) : null}
            </div>
          }
        >
          <ExerciseRenderer
            exercise={exercise}
            current={index + 1}
            total={session.exercises.length}
            showProgress={false}
            attemptId={attemptIds[exercise.id]}
            assessmentMode
            initialAnswer={drafts[exercise.id]}
            draftSaved={savedExerciseIds.has(exercise.id)}
            onAssessmentDirty={() => {
              setSavedExerciseIds((current) => {
                const next = new Set(current);
                next.delete(exercise.id);
                return next;
              });
            }}
            onAssessmentAnswer={async (answer) => {
              const attemptId = attemptIds[exercise.id];
              if (!attemptId) throw new Error("Lượt làm câu hỏi chưa sẵn sàng.");
              const saved = await learningApi.submitAssessmentAttempt(attemptId, answer);
              setSavedExerciseIds((current) => new Set(current).add(exercise.id));
              setDrafts((current) => ({ ...current, [exercise.id]: answer }));
              return saved;
            }}
          />
        </ExerciseSessionFrame>
      ) : error ? (
        <div className="learning-empty-state">
          <ErrorState message={error} />
          <div className="learning-actions">
            <Button type="button" onClick={() => setRetryCount((count) => count + 1)}>
              Thử lại
            </Button>
            <Link className="button secondary" to="/student/assignments">
              Về bài được giao
            </Link>
          </div>
        </div>
      ) : (
        <LoadingState />
      )}
      {session && error ? <ErrorState message={error} /> : null}
    </section>
  );
}
