import { ArrowRight, Play } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  CatemyAvatarSvg,
  CatemyHeroSceneSvg,
  CatemyMiniCatSvg,
} from "../../../components/ui/CatemyMascot";
import { ErrorState, LoadingState } from "../../../components/ui/States";
import type { MasteryLevel } from "../../../types/learning";
import {
  useLatestAssessmentResult,
  useLesson,
  useMastery,
} from "../hooks/useLearning";
import "./studentHomeV4.css";
import "./studentLessonDetailV4.css";

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  MASTERED: "Đã thành thạo",
  NEARLY_MASTERED: "Gần thành thạo",
  DEVELOPING: "Đang phát triển",
  NOT_STARTED: "Chưa đánh giá",
};

export function StudentLessonDetailPageV4() {
  const { lessonId = "" } = useParams();
  const query = useLesson(lessonId);
  const mastery = useMastery(query.data?.skills[0]?.skill.id ?? "");
  const latestAssessment = useLatestAssessmentResult(lessonId);

  if (query.isLoading) {
    return (
      <div className="sldv4-container" style={{ padding: "32px 20px" }}>
        <LoadingState />
      </div>
    );
  }

  if (query.error) {
    return (
      <div className="sldv4-container" style={{ padding: "32px 20px" }}>
        <ErrorState
          message={
            query.error instanceof Error
              ? query.error.message
              : "Không tải được thông tin bài học."
          }
        />
      </div>
    );
  }

  if (!query.data) return null;

  const lesson = query.data;

  return (
    <div className="sldv4-page">
      {/* 1. HERO */}
      <section className="sldv4-hero-wrap">
        <div className="sldv4-container">
          <nav className="sldv4-breadcrumb" aria-label="Đường dẫn">
            <Link to="/student">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link to="/student/subjects/subject-math-1/topics">Chủ đề</Link>
            <span aria-hidden="true">/</span>
            <span>{lesson.title}</span>
          </nav>

          <div className="sldv4-hero">
            <div className="sldv4-hero-body">
              <div className="sldv4-hero-pills">
                <span className="sldv4-pill">{lesson.minutes} phút</span>
                {mastery.data ? (
                  <span className="sldv4-pill sldv4-pill--yellow" role="status">
                    {MASTERY_LABELS[mastery.data.level]}
                  </span>
                ) : null}
                {latestAssessment.data ? (
                  <span className="sldv4-pill">
                    Kiểm tra gần nhất: {latestAssessment.data.correctCount}/
                    {latestAssessment.data.total} câu đúng
                  </span>
                ) : null}
              </div>

              <h1 className="sldv4-hero-title">{lesson.title}</h1>
            </div>

            <div className="sldv4-hero-art">
              <CatemyHeroSceneSvg />
            </div>
          </div>
        </div>
      </section>

      {/* 2. THREE ACTIVITY CARDS */}
      <section className="sldv4-band sldv4-band--violet" aria-labelledby="sldv4-activities-title">
        <div className="sldv4-container">
          <div className="sldv4-band-head">
            <h2 id="sldv4-activities-title" className="sldv4-band-title">
              Chọn hoạt động
            </h2>
            <div className="sldv4-band-underline" aria-hidden="true" />
          </div>

          <div className="sldv4-action-grid">
            <article className="sldv4-action-card">
              <div className="sldv4-action-top sldv4-action-top--learn">
                <div>
                  <span className="sldv4-action-step">Bước 1</span>
                  <h3 className="sldv4-action-name">Học bài</h3>
                </div>
                <CatemyMiniCatSvg variant="catemy" className="sldv4-action-cat" />
              </div>
              <div className="sldv4-action-foot">
                <Link
                  className="shv4-btn shv4-btn--yellow sldv4-action-btn"
                  to={`/student/lessons/${lessonId}/learn`}
                >
                  <Play aria-hidden="true" size={18} />
                  <span>Học bài</span>
                </Link>
              </div>
            </article>

            <article className="sldv4-action-card">
              <div className="sldv4-action-top sldv4-action-top--practice">
                <div>
                  <span className="sldv4-action-step">Bước 2</span>
                  <h3 className="sldv4-action-name">Luyện tập</h3>
                </div>
                <CatemyMiniCatSvg variant="orange" className="sldv4-action-cat" />
              </div>
              <div className="sldv4-action-foot">
                <Link
                  className="shv4-btn shv4-btn--yellow sldv4-action-btn"
                  to={`/student/lessons/${lessonId}/practice`}
                >
                  <span>Luyện tập</span>
                  <ArrowRight aria-hidden="true" size={18} />
                </Link>
              </div>
            </article>

            <article className="sldv4-action-card">
              <div className="sldv4-action-top sldv4-action-top--assess">
                <div>
                  <span className="sldv4-action-step">Bước 3</span>
                  <h3 className="sldv4-action-name">Kiểm tra</h3>
                </div>
                <CatemyMiniCatSvg variant="pinkpatch" className="sldv4-action-cat" />
              </div>
              <div className="sldv4-action-foot">
                <Link
                  className="shv4-btn shv4-btn--white sldv4-action-btn"
                  to={`/student/lessons/${lessonId}/assessment`}
                >
                  <span>Kiểm tra</span>
                  <ArrowRight aria-hidden="true" size={18} />
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 3. FOOTER */}
      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}
