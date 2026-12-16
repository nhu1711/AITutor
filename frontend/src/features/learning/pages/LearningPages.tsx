import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import { Button } from "../../../components/ui/Button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/States";
import { LessonVideoPlayer } from "../components/LessonVideoPlayer";
import { InteractiveLessonPlayer } from "../components/InteractiveLessonPlayer";
import { findInteractiveLessonFromComponents } from "../data/interactiveLessons";
import {
  LessonMaterialContent,
  findPrimaryVideoCaption,
  hasRenderableMaterialContent,
} from "../components/LessonMaterialContent";
import { ExerciseRenderer } from "../components/ExerciseRenderer";
import { StudentHomePageV4 } from "./StudentHomePageV4";
import { StudentTopicsPageV4 } from "./StudentTopicsPageV4";
import { StudentLessonDetailPageV4 } from "./StudentLessonDetailPageV4";
import { StudentGradesPageV4, StudentSubjectsPageV4 } from "./StudentCatalogPagesV4";
import { CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";
import "../components/studentSessionV4.css";
import { AiTutorPanel } from "../components/AiTutorPanel";
import { CelebrationEffect } from "../components/CelebrationEffect";
import { ExerciseSessionFrame } from "../components/ExerciseSessionFrame";
import { NumberLine } from "../components/NumberSequenceExercises";
import { celebrationConfig } from "../config/celebrationConfig";
import {
  useAssessment,
  useLesson,
  useLessons,
  useMaterial,
  usePracticeExercises,
  useCompletedPractice,
} from "../hooks/useLearning";
import { learningApi } from "../api/learningApi";
import { formatMasteryLabel } from "../domain/mastery";
import type {
  AssessmentResult,
  AssessmentSessionStart,
  ExerciseAnswer,
  PracticeProgress,
} from "../../../types/learning";

function QueryState({
  loading,
  error,
  children,
}: {
  loading: boolean;
  error: Error | null;
  children: React.ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error.message} />;
  return <>{children}</>;
}

export function LearningBreadcrumb({
  items,
}: {
  items: Array<{ label: string; to?: string }>;
}) {
  return (
    <nav className="learning-breadcrumb" aria-label="Đường dẫn bài học">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`}>
          {item.to ? (
            <Link to={item.to}>{item.label}</Link>
          ) : (
            <strong>{item.label}</strong>
          )}
          {index < items.length - 1 ? <span aria-hidden="true">/</span> : null}
        </span>
      ))}
    </nav>
  );
}

export function StudentDashboardPage() {
  return <StudentHomePageV4 />;
}

export function GradesPage() {
  return <StudentGradesPageV4 />;
}

export function SubjectsPage() {
  return <StudentSubjectsPageV4 />;
}

export function TopicsPage() {
  return <StudentTopicsPageV4 />;
}

export function LessonsPage() {
  const { topicId = "" } = useParams();
  const query = useLessons(topicId);
  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[
          { label: "Trang chủ", to: "/student" },
          { label: "Toán", to: "/student/grades/grade-1/subjects" },
          { label: "Các số từ 0 đến 10" },
          { label: "Bài học" },
        ]}
      />
      <header className="curriculum-intro curriculum-intro--lessons">
        <div>
          <h1>Các số từ 0 đến 10</h1>
        </div>
      </header>
      <QueryState loading={query.isLoading} error={query.error}>
        <div className="lesson-timeline">
          {query.data?.map((lesson, index) => (
            <article className="lesson-timeline-card" key={lesson.id}>
              <div className="lesson-timeline-step" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </div>
              <div className="lesson-timeline-content">
                <h2>{lesson.title}</h2>
                <small>
                  <Clock3 aria-hidden="true" size={16} /> Khoảng{" "}
                  {lesson.minutes} phút
                </small>
              </div>
              <Link className="button" to={`/student/lessons/${lesson.id}`}>
                Mở bài học
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </article>
          ))}
        </div>
      </QueryState>
    </section>
  );
}

export function LessonDetailPage() {
  return <StudentLessonDetailPageV4 />;
}

export function LearnPage() {
  const { lessonId = "" } = useParams();
  const query = useMaterial(lessonId);
  const interactiveLesson = query.data
    ? findInteractiveLessonFromComponents(query.data.components)
    : undefined;
  const hasContent = query.data
    ? hasRenderableMaterialContent(query.data.components, query.data.video)
    : false;
  const videoCaption = query.data
    ? findPrimaryVideoCaption(query.data.components, query.data.video)
    : null;
  const hasVideo = query.data ? query.data.video.kind !== "NONE" : false;
  const showMaterialCard =
    hasContent ||
    lessonId === "lesson-num-order" ||
    lessonId === "lesson-num-read" ||
    lessonId === "lesson-num-write";

  type LearnTabId = "interactive" | "video" | "material";
  const tabs: Array<{ id: LearnTabId; label: string }> = [];
  if (interactiveLesson) {
    tabs.push({ id: "interactive", label: "Bài giảng tương tác" });
  }
  if (hasVideo || (!interactiveLesson && !showMaterialCard)) {
    tabs.push({ id: "video", label: "Video bài giảng" });
  }
  if (showMaterialCard) {
    tabs.push({ id: "material", label: "Tài liệu bài học" });
  }

  const [selectedTab, setSelectedTab] = useState<LearnTabId | null>(null);
  useEffect(() => {
    setSelectedTab(null);
  }, [lessonId]);

  const activeTab: LearnTabId =
    selectedTab && tabs.some((t) => t.id === selectedTab)
      ? selectedTab
      : tabs[0]?.id ?? "video";

  return (
    <QueryState loading={query.isLoading} error={query.error}>
      {query.data ? (
        <section className="learning-page learn-v4-page">
          <LearningBreadcrumb
            items={[
              { label: "Bài học", to: `/student/lessons/${lessonId}` },
              { label: "Học bài" },
            ]}
          />
          <header className="learn-v4-banner">
            <div className="learn-v4-banner-left">
              <CatemyMiniCatSvg variant="catemy" className="learn-v4-banner-cat" />
              <div>
                <span className="learn-v4-banner-kicker">Học bài</span>
                <h1>{query.data.title}</h1>
              </div>
            </div>
            <Link
              className="shv4-btn shv4-btn--yellow shv4-btn--sm"
              to={`/student/lessons/${lessonId}/practice`}
            >
              <span>Luyện tập ngay</span>
              <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </header>

          {tabs.length > 1 ? (
            <div
              className="learn-v4-tabs"
              role="tablist"
              aria-label="Học liệu của bài học"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`learn-v4-tab ${activeTab === tab.id ? "is-active" : ""}`}
                  onClick={() => setSelectedTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          {activeTab === "interactive" && interactiveLesson ? (
            <InteractiveLessonPlayer
              lesson={interactiveLesson}
              practiceTo={`/student/lessons/${lessonId}/practice`}
            />
          ) : null}

          {activeTab === "video" ? (
            <>
              <LessonVideoPlayer
                video={query.data.video}
                backTo={`/student/lessons/${lessonId}`}
                practiceTo={`/student/lessons/${lessonId}/practice`}
              />
              {videoCaption ? (
                <div className="lesson-material-caption-box">
                  {videoCaption.text ? <p>{videoCaption.text}</p> : null}
                  {videoCaption.transcript ? (
                    <p className="lesson-material-transcript">
                      <strong>Lời dẫn:</strong> {videoCaption.transcript}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {activeTab === "material" && showMaterialCard ? (
            <section className="exercise-card" aria-label="Nội dung bài học">
              <LessonMaterialContent
                components={query.data.components}
                primaryVideo={query.data.video}
              />
              {lessonId === "lesson-num-order" ? <NumberLine /> : null}
              {lessonId === "lesson-num-read" ? (
                <div className="choice-list" aria-label="Các số từ 0 đến 10">
                  {Array.from({ length: 11 }, (_, number) => (
                    <span className="learning-chip" key={number}>{number}</span>
                  ))}
                </div>
              ) : null}
              {lessonId === "lesson-num-write" ? (
                <div className="choice-list" aria-label="Ví dụ chữ số">
                  <span className="learning-chip">0</span>
                  <span className="learning-chip">1</span>
                  <span className="learning-chip">2</span>
                  <span className="learning-chip">3</span>
                </div>
              ) : null}
              <div className="learning-actions lesson-material-actions">
                <Link
                  className="shv4-btn shv4-btn--white shv4-btn--sm"
                  to={`/student/lessons/${lessonId}`}
                >
                  <ArrowLeft aria-hidden="true" size={18} />
                  <span>Quay lại bài học</span>
                </Link>
                <Link
                  className="shv4-btn shv4-btn--yellow shv4-btn--sm"
                  to={`/student/lessons/${lessonId}/practice`}
                >
                  <span>Đi tới luyện tập</span>
                  <ArrowRight aria-hidden="true" size={17} />
                </Link>
              </div>
            </section>
          ) : null}
        </section>
      ) : null}
    </QueryState>
  );
}

export function PracticePage() {
  const { lessonId = "" } = useParams();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const query = usePracticeExercises(lessonId);
  const lessonQuery = useLesson(lessonId);
  const completedQuery = useCompletedPractice(lessonId);
  const [index, setIndex] = useState(0);
  const [practiceCompleteKey, setPracticeCompleteKey] = useState<string>();
  const [practiceRunId, setPracticeRunId] = useState<string>();
  const [practiceProgress, setPracticeProgress] = useState<PracticeProgress>();
  const [practiceResetKey, setPracticeResetKey] = useState(0);
  const [flaggedQuestionIndexes, setFlaggedQuestionIndexes] = useState<
    Set<number>
  >(() => new Set());
  const completedExerciseIdsRef = useRef(new Set<string>());
  const [completedExerciseIds, setCompletedExerciseIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    completedExerciseIdsRef.current = new Set();
    setCompletedExerciseIds(new Set());
    setIndex(0);
  }, [lessonId, profile?.id]);

  useEffect(() => {
    if (!completedQuery.data) return;
    for (const id of completedQuery.data.exerciseIds) completedExerciseIdsRef.current.add(id);
    setCompletedExerciseIds(new Set(completedExerciseIdsRef.current));
  }, [completedQuery.data]);

  useEffect(() => {
    const exercise = query.data?.[index];
    if (!exercise || !lessonId) return;
    let active = true;
    setPracticeRunId(undefined);
    setPracticeProgress(undefined);
    learningApi
      .openPracticeExercise(exercise.id, lessonId)
      .then(({ progress, run }) => {
        if (active) {
          setPracticeProgress(progress);
          setPracticeRunId(run?.id);
        }
      })
      .catch(() => {
        if (active) {
          setPracticeRunId(undefined);
          setPracticeProgress(undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [index, lessonId, query.data]);

  function recordPracticeCompletion(exerciseId: string, attemptId: string) {
    void queryClient.invalidateQueries({ queryKey: ["student-profile"] });
    if (completedExerciseIdsRef.current.has(exerciseId)) return;
    completedExerciseIdsRef.current.add(exerciseId);
    setCompletedExerciseIds(new Set(completedExerciseIdsRef.current));
    const nextExerciseIds = [...completedExerciseIdsRef.current];
    if (nextExerciseIds.length === query.data?.length) {
      setPracticeCompleteKey(attemptId);
    }
  }

  return (
    <QueryState loading={query.isLoading || lessonQuery.isLoading} error={query.error ?? lessonQuery.error}>
      {query.data?.[index] ? (
        <section className="learning-page session-v4-page is-practice">
          <LearningBreadcrumb
            items={[
              { label: "Bài học", to: `/student/lessons/${lessonId}` },
              { label: "Luyện tập" },
            ]}
          />
          <ExerciseSessionFrame
            mode="PRACTICE"
            title={lessonQuery.data?.title}
            current={index + 1}
            total={query.data.length}
            completedQuestionIndexes={completedQuery.isSuccess || completedExerciseIds.size > 0
              ? new Set(query.data.flatMap((exercise, exerciseIndex) => completedExerciseIds.has(exercise.id) ? [exerciseIndex] : []))
              : undefined}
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
                  disabled={index === query.data.length - 1}
                  onClick={() => setIndex((current) => current + 1)}
                  aria-label="Câu tiếp theo"
                  title="Câu tiếp theo"
                >
                  <ArrowRight aria-hidden="true" size={20} />
                </Button>
              </div>
            }
          >
            {completedQuery.isError ? <p role="status">Chưa tải được tiến độ các câu đã làm. Em vẫn có thể tiếp tục luyện tập.</p> : null}
            <ExerciseRenderer
              key={`${query.data[index].id}-${practiceResetKey}`}
              exercise={query.data[index]}
              current={index + 1}
              total={query.data.length}
              showProgress={false}
              attemptId={practiceRunId}
              practiceProgress={practiceProgress}
              onGraded={(graded) =>
                recordPracticeCompletion(query.data[index].id, graded.attemptId)
              }
              onRestart={async () => {
                const run = await learningApi.restartPracticeRun(
                  query.data[index].id,
                  lessonId,
                );
                setPracticeProgress(undefined);
                setPracticeRunId(run.id);
              }}
            />
            <AiTutorPanel
              runId={practiceRunId}
              onRestart={async () => {
                const run = await learningApi.restartPracticeRun(
                  query.data[index].id,
                  lessonId,
                );
                setPracticeProgress(undefined);
                setPracticeRunId(run.id);
                setPracticeResetKey((k) => k + 1);
              }}
            />
            <CelebrationEffect
              event={practiceCompleteKey ? "PRACTICE_COMPLETE" : null}
              eventKey={practiceCompleteKey}
              config={celebrationConfig}
            />
          </ExerciseSessionFrame>
        </section>
      ) : (
        <EmptyState message="Chưa có bài luyện tập." />
      )}
    </QueryState>
  );
}

export function AssessmentPage() {
  const { lessonId = "" } = useParams();
  const queryClient = useQueryClient();
  const query = useAssessment(lessonId);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<AssessmentResult>();
  const [error, setError] = useState<string>();
  const [isFinishing, setIsFinishing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [session, setSession] = useState<AssessmentSessionStart>();
  const [assessmentAttemptIds, setAssessmentAttemptIds] = useState<
    Record<string, string>
  >({});
  const [assessmentDrafts, setAssessmentDrafts] = useState<Record<string, ExerciseAnswer>>({});
  const [savedExerciseIds, setSavedExerciseIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [flaggedQuestionIndexes, setFlaggedQuestionIndexes] = useState<
    Set<number>
  >(() => new Set());
  const sessionStartedForAssessment = useRef<string | undefined>(undefined);
  const navigate = useNavigate();
  const assessment = query.data;

  useEffect(() => {
    sessionStartedForAssessment.current = undefined;
    setIndex(0);
    setResult(undefined);
    setError(undefined);
    setIsFinishing(false);
    setSession(undefined);
    setAssessmentAttemptIds({});
    setAssessmentDrafts({});
    setSavedExerciseIds(new Set());
    setFlaggedQuestionIndexes(new Set());
  }, [lessonId]);

  useEffect(() => {
    const startKey = assessment ? `${assessment.id}:${retryCount}` : undefined;
    if (!assessment || sessionStartedForAssessment.current === startKey) {
      return;
    }
    sessionStartedForAssessment.current = startKey;
    let active = true;
    setError(undefined);
    learningApi
      .startAssessmentSession(assessment.id)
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
              : "Không thể bắt đầu bài kiểm tra.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [assessment, retryCount]);

  const exercise = session?.exercises[index];
  useEffect(() => {
    if (!session || !exercise || assessmentAttemptIds[exercise.id]) return;
    let active = true;
    learningApi
      .startAssessmentAttempt(session.id, exercise.id)
      .then((attempt) => {
        if (active) {
          setAssessmentAttemptIds((current) => ({
            ...current,
            [exercise.id]: attempt.id,
          }));
          if (attempt.answer) {
            const answer = attempt.answer;
            setAssessmentDrafts((current) => ({ ...current, [exercise.id]: answer }));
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
  }, [assessmentAttemptIds, exercise, session]);

  if (query.isLoading) return <LoadingState />;
  if (query.error) return <ErrorState message={query.error.message} />;
  if (!assessment) return <EmptyState message="Chưa có bài kiểm tra." />;
  async function finish() {
    if (!session || isFinishing) return;
    setError(undefined);
    setIsFinishing(true);
    try {
      const completed = await learningApi.completeAssessmentSession(session.id);
      setResult(completed);
      void queryClient.invalidateQueries({ queryKey: ["student-profile"] });
      void queryClient.invalidateQueries({ queryKey: ["mastery"] });
      void queryClient.invalidateQueries({ queryKey: ["latest-assessment", lessonId] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Không thể nộp bài.");
    } finally {
      setIsFinishing(false);
    }
  }
  if (result)
    return (
      <section className="learning-page session-v4-page is-assessment">
        <CelebrationEffect
          event={result.mastery === "MASTERED" ? "MASTERED" : null}
          eventKey={
            result.mastery === "MASTERED"
              ? `${result.assessmentId}-${result.mastery}-${result.correctCount}`
              : undefined
          }
          config={celebrationConfig}
        />
        <section className="assessment-result is-v4">
          <CatemyMiniCatSvg
            variant={result.mastery === "MASTERED" ? "yellow" : "catemy"}
            className="assessment-v4-result-cat"
          />
          <h1>
            {result.mastery === "MASTERED"
              ? "Em đã làm rất tốt!"
              : "Em đã hoàn thành bài kiểm tra"}
          </h1>
          <p className="assessment-v4-score">
            Em trả lời đúng {result.correctCount}/{result.total} câu.
          </p>
          <strong className="assessment-v4-mastery">Mức kỹ năng: {formatMasteryLabel(result.mastery)}</strong>
          <p>{result.recommendation}</p>
          <div className="learning-actions">
            <Button
              className="shv4-btn shv4-btn--yellow shv4-btn--sm"
              onClick={() => navigate(`/student/lessons/${lessonId}/practice`)}
            >
              Luyện thêm
            </Button>
            <Link
              className="shv4-btn shv4-btn--white shv4-btn--sm"
              to="/student/profile/results"
            >
              Xem kết quả bài làm
            </Link>
            <Link
              className="shv4-btn shv4-btn--white shv4-btn--sm"
              to={`/student/lessons/${lessonId}`}
            >
              Về bài học
            </Link>
          </div>
        </section>
      </section>
    );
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
    <section className="learning-page session-v4-page is-assessment">
      <LearningBreadcrumb
        items={[
          { label: "Bài học", to: `/student/lessons/${lessonId}` },
          { label: "Kiểm tra" },
        ]}
      />
      {session && exercise ? (
        <ExerciseSessionFrame
          mode="ASSESSMENT"
          title={assessment.title}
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
                <Button
                  onClick={finish}
                  disabled={remainingCount > 0 || isFinishing}
                >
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
            attemptId={assessmentAttemptIds[exercise.id]}
            assessmentMode
            initialAnswer={assessmentDrafts[exercise.id]}
            draftSaved={savedExerciseIds.has(exercise.id)}
            onAssessmentDirty={() => {
              setSavedExerciseIds((current) => {
                const next = new Set(current);
                next.delete(exercise.id);
                return next;
              });
            }}
            onAssessmentAnswer={async (answer) => {
              const attemptId = assessmentAttemptIds[exercise.id];
              if (!attemptId)
                throw new Error("Lượt làm câu hỏi chưa sẵn sàng.");
              const graded = await learningApi.submitAssessmentAttempt(
                attemptId,
                answer,
              );
              setSavedExerciseIds((current) =>
                new Set(current).add(exercise.id),
              );
              setAssessmentDrafts((current) => ({ ...current, [exercise.id]: answer }));
              return graded;
            }}
          />
        </ExerciseSessionFrame>
      ) : error ? (
        <div className="learning-empty-state">
          <ErrorState message={error} />
          <div className="learning-actions">
            <Button onClick={() => setRetryCount((count) => count + 1)}>
              Thử lại
            </Button>
            <Link className="button secondary" to={`/student/lessons/${lessonId}`}>
              Về bài học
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
