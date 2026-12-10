import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock3,
  Play,
  Sparkles,
  Target,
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
import {
  LessonMaterialContent,
  hasRenderableMaterialContent,
} from "../components/LessonMaterialContent";
import { ExerciseRenderer } from "../components/ExerciseRenderer";
import { AiTutorPanel } from "../components/AiTutorPanel";
import { CelebrationEffect } from "../components/CelebrationEffect";
import { ExerciseSessionFrame } from "../components/ExerciseSessionFrame";
import { NumberLine } from "../components/NumberSequenceExercises";
import { celebrationConfig } from "../config/celebrationConfig";
import {
  useAssessment,
  useGrades,
  useLesson,
  useLatestAssessmentResult,
  useLessons,
  useMaterial,
  useMastery,
  usePracticeExercises,
  useCompletedPractice,
  useSubjects,
  useSubjectOutline,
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

function CatalogCard({
  title,
  description,
  to,
  badge,
}: {
  title: string;
  description: string;
  to: string;
  badge?: string;
}) {
  return (
    <article className="learning-catalog-card">
      {badge ? <span className="learning-chip">{badge}</span> : null}
      <h2>{title}</h2>
      <p>{description}</p>
      <Link className="button" to={to}>
        Khám phá
      </Link>
    </article>
  );
}

export function StudentDashboardPage() {
  return (
    <section className="learning-dashboard">
      <div className="learning-hero">
        <span className="learning-chip">Hành trình hôm nay</span>
        <h1>Hãy bắt đầu khám phá cùng gia sư Catemy nhé.</h1>
        <div className="learning-actions">
          <Link className="button" to="/student/assignments">
            Bài được giao
          </Link>
          <Link className="button secondary" to="/student/grades">
            Vào học bài
          </Link>
        </div>
        <img
          className="learning-hero-cat"
          src="/images/cat-encourage-cutout-v2.png"
          alt=""
          aria-hidden="true"
        />
      </div>
      <section className="learning-step-grid" aria-label="Ba bước học tập">
        <article>
          <BookOpen aria-hidden="true" />
          <h2>Học</h2>
          <p>Xem hướng dẫn ngắn gọn.</p>
        </article>
        <article>
          <Sparkles aria-hidden="true" />
          <h2>Luyện tập</h2>
          <p>Đếm, chạm và kéo thả.</p>
        </article>
        <article>
          <ClipboardCheck aria-hidden="true" />
          <h2>Kiểm tra</h2>
          <p>Nhìn lại kỹ năng của em.</p>
        </article>
      </section>
    </section>
  );
}

export function GradesPage() {
  const query = useGrades();
  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[{ label: "Trang chủ", to: "/student" }, { label: "Chọn lớp" }]}
      />
      <header className="learning-page-heading">
        <span>Lộ trình học</span>
        <h1>Em đang học lớp mấy?</h1>
        <p>Chọn lớp để xem những môn học đang sẵn sàng.</p>
      </header>
      <QueryState loading={query.isLoading} error={query.error}>
        <div className="learning-card-grid">
          {query.data?.map((grade) => (
            <CatalogCard
              key={grade.id}
              title={grade.name}
              description={grade.description}
              to={`/student/grades/${grade.id}/subjects`}
              badge={`Khối ${grade.code}`}
            />
          ))}
        </div>
      </QueryState>
    </section>
  );
}

export function SubjectsPage() {
  const { gradeId = "" } = useParams();
  const query = useSubjects(gradeId);
  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[
          { label: "Trang chủ", to: "/student" },
          { label: "Lớp 1", to: "/student/grades" },
          { label: "Môn học" },
        ]}
      />
      <header className="curriculum-intro">
        <span className="learning-chip">Lớp 1</span>
        <div>
          <p className="curriculum-eyebrow">Chương trình của em</p>
          <h1>Hôm nay em muốn học môn gì?</h1>
          <p>Mỗi môn có một hành trình riêng để em khám phá từng bước.</p>
        </div>
      </header>
      <QueryState loading={query.isLoading} error={query.error}>
        <div className="subject-tiles">
          {query.data?.map((subject) =>
            subject.available ? (
              <article className="subject-tile" key={subject.id}>
                <div className="subject-tile-icon" aria-hidden="true">
                  <Calculator size={30} />
                </div>
                <div className="subject-tile-content">
                  <h2>{subject.name}</h2>
                  <p>{subject.description}</p>
                </div>
                <Link
                  className="subject-tile-action"
                  to={`/student/subjects/${subject.id}/topics`}
                >
                  Vào học
                  <ArrowRight aria-hidden="true" size={20} />
                </Link>
              </article>
            ) : (
              <article className="subject-tile is-disabled" key={subject.id}>
                <div className="subject-tile-icon" aria-hidden="true">
                  <BookOpen size={30} />
                </div>
                <div className="subject-tile-content">
                  <h2>{subject.name}</h2>
                  <p>{subject.description}</p>
                  <span>Đang chuẩn bị</span>
                </div>
              </article>
            ),
          )}
        </div>
      </QueryState>
    </section>
  );
}

export function TopicsPage() {
  const { subjectId = "" } = useParams();
  const query = useSubjectOutline(subjectId);
  const [collapsedTopicIds, setCollapsedTopicIds] = useState<Set<string>>(
    () => new Set(),
  );

  function toggleTopic(topicId: string) {
    setCollapsedTopicIds((current) => {
      const next = new Set(current);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  }

  return (
    <section className="learning-page">
      <LearningBreadcrumb
        items={[
          { label: "Trang chủ", to: "/student" },
          { label: "Lớp 1", to: "/student/grades" },
          { label: "Toán", to: "/student/grades/grade-1/subjects" },
          { label: "Chủ đề" },
        ]}
      />
      <header className="curriculum-intro curriculum-intro--math">
        <span className="learning-chip">Toán · Lớp 1</span>
        <div>
          <p className="curriculum-eyebrow">Bản đồ môn học</p>
          <h1>Em muốn khám phá điều gì trước?</h1>
        </div>
      </header>
      <QueryState loading={query.isLoading} error={query.error}>
        {query.data?.length ? (
          <div className="course-outline-list">
            {query.data.map((topic, topicIndex) => {
              const isOpen = !collapsedTopicIds.has(topic.id);
              const panelId = `topic-panel-${topic.id}`;
              return (
                <section className="course-outline-section" key={topic.id}>
                  <button
                    className="course-outline-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleTopic(topic.id)}
                  >
                    <span className="course-outline-index" aria-hidden="true">
                      {String(topicIndex + 1).padStart(2, "0")}
                    </span>
                    <span className="course-outline-toggle-copy">
                      <strong>{topic.name}</strong>
                    </span>
                    {isOpen ? (
                      <ChevronUp aria-hidden="true" size={22} />
                    ) : (
                      <ChevronDown aria-hidden="true" size={22} />
                    )}
                  </button>
                  {isOpen ? (
                    <div className="course-outline-content" id={panelId}>
                      {topic.lessons.map((lesson, lessonIndex) => (
                        <article
                          className="course-outline-lesson"
                          key={lesson.id}
                        >
                          <div
                            className="course-outline-lesson-order"
                            aria-hidden="true"
                          >
                            {lessonIndex + 1}
                          </div>
                          <div className="course-outline-lesson-copy">
                            <h2>{lesson.title}</h2>
                          </div>
                          <div className="course-outline-lesson-actions">
                            <small>
                              <Clock3 aria-hidden="true" size={16} />
                              {lesson.minutes} phút
                            </small>
                            <Link
                              className="button secondary"
                              to={`/student/lessons/${lesson.id}`}
                            >
                              Vào bài học
                              <ArrowRight aria-hidden="true" size={18} />
                            </Link>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : (
          <EmptyState message="Chủ đề đang được chuẩn bị." />
        )}
      </QueryState>
    </section>
  );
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
  const { lessonId = "" } = useParams();
  const query = useLesson(lessonId);
  const mastery = useMastery(query.data?.skills[0]?.skill.id ?? "");
  const latestAssessment = useLatestAssessmentResult(lessonId);
  return (
    <QueryState loading={query.isLoading} error={query.error}>
      {query.data ? (
        <section className="learning-page">
          <LearningBreadcrumb
            items={[
              { label: "Trang chủ", to: "/student" },
              {
                label: "Chủ đề Toán",
                to: "/student/subjects/subject-math-1/topics",
              },
              { label: query.data.title },
            ]}
          />
          <div className="lesson-detail-hero">
            <div className="lesson-detail-main">
              <h1>{query.data.title}</h1>
              <div className="learning-actions">
                <Link
                  className="button"
                  to={`/student/lessons/${lessonId}/learn`}
                >
                  <Play aria-hidden="true" size={18} />
                  Học bài
                </Link>
                <Link
                  className="button secondary"
                  to={`/student/lessons/${lessonId}/practice`}
                >
                  Luyện tập
                </Link>
                <Link
                  className="button secondary"
                  to={`/student/lessons/${lessonId}/assessment`}
                >
                  Kiểm tra
                </Link>
              </div>
            </div>
            <aside
              className="lesson-detail-summary lesson-detail-summary--with-cat"
              aria-label="Tóm tắt bài học"
            >
              <Target aria-hidden="true" size={30} />
              <strong>Kỹ năng chính</strong>
              <span>{query.data.skills[0]?.skill.name}</span>
              {mastery.data ? (
                <small role="status">Mức kỹ năng: {formatMasteryLabel(mastery.data.level)}</small>
              ) : null}
              {latestAssessment.data ? (
                <small>Lần kiểm tra gần nhất: {latestAssessment.data.correctCount}/{latestAssessment.data.total} câu đúng</small>
              ) : null}
              <small>
                <Clock3 aria-hidden="true" size={15} /> {query.data.minutes}{" "}
                phút
              </small>
              <img
                className="learning-card-cat learning-card-cat--summary"
                src="/images/cat-celebrate-cutout-v2.png"
                alt=""
                aria-hidden="true"
              />
            </aside>
          </div>
          <section className="lesson-skills">
            <h2>Kỹ năng trong bài</h2>
            {query.data.skills.map((lessonSkill) => (
              <article key={lessonSkill.skill.id}>
                <span
                  className={
                    lessonSkill.role === "PRIMARY"
                      ? "learning-chip"
                      : "learning-chip subdued"
                  }
                >
                  {lessonSkill.role === "PRIMARY"
                    ? "Kỹ năng mục tiêu"
                    : "Kỹ năng hỗ trợ"}
                </span>
                <h3>{lessonSkill.skill.name}</h3>
                <p>{lessonSkill.skill.observableIndicator}</p>
              </article>
            ))}
          </section>
        </section>
      ) : null}
    </QueryState>
  );
}

export function LearnPage() {
  const { lessonId = "" } = useParams();
  const query = useMaterial(lessonId);
  const hasContent = query.data
    ? hasRenderableMaterialContent(query.data.components)
    : false;
  const hasVideo = query.data ? query.data.video.kind !== "NONE" : false;

  return (
    <QueryState loading={query.isLoading} error={query.error}>
      {query.data ? (
        <section className="learning-page">
          <LearningBreadcrumb
            items={[
              { label: "Bài học", to: `/student/lessons/${lessonId}` },
              { label: "Học bài" },
            ]}
          />
          {hasVideo || !hasContent ? (
            <LessonVideoPlayer
              video={query.data.video}
              backTo={`/student/lessons/${lessonId}`}
              practiceTo={`/student/lessons/${lessonId}/practice`}
            />
          ) : null}
          {hasContent ||
          lessonId === "lesson-num-order" ||
          lessonId === "lesson-num-read" ||
          lessonId === "lesson-num-write" ? (
            <section className="exercise-card" aria-label="Nội dung bài học">
              <h1>{query.data.title}</h1>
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
                  className="button secondary"
                  to={`/student/lessons/${lessonId}`}
                >
                  <ArrowLeft aria-hidden="true" size={18} />
                  Quay lại bài học
                </Link>
                <Link
                  className="button"
                  to={`/student/lessons/${lessonId}/practice`}
                >
                  Đi tới luyện tập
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
        <section className="learning-page">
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
      <section className="learning-page">
        <CelebrationEffect
          event={result.mastery === "MASTERED" ? "MASTERED" : null}
          eventKey={
            result.mastery === "MASTERED"
              ? `${result.assessmentId}-${result.mastery}-${result.correctCount}`
              : undefined
          }
          config={celebrationConfig}
        />
        <section className="assessment-result">
          <CheckCircle2 aria-hidden="true" size={46} />
          <h1>
            {result.mastery === "MASTERED"
              ? "Em đã làm rất tốt!"
              : "Em đã hoàn thành bài kiểm tra"}
          </h1>
          <p>
            Em trả lời đúng {result.correctCount}/{result.total} câu.
          </p>
          <strong>Mức kỹ năng: {formatMasteryLabel(result.mastery)}</strong>
          <p>{result.recommendation}</p>
          <div className="learning-actions">
            <Button
              onClick={() => navigate(`/student/lessons/${lessonId}/practice`)}
            >
              Luyện thêm
            </Button>
            <Link
              className="button secondary"
              to="/student/profile/results"
            >
              Xem kết quả bài làm
            </Link>
            <Link
              className="button secondary"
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
    <section className="learning-page">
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
