import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  CatemyAvatarSvg,
  CatemyExploreSvg,
  CatemyMiniCatSvg,
  type MiniCatVariant,
} from "../../../components/ui/CatemyMascot";
import { EmptyState, ErrorState, LoadingState } from "../../../components/ui/States";
import { useSubjectOutline } from "../hooks/useLearning";
import "./studentHomeV4.css";
import "./studentTopicsV4.css";

const BAND_THEMES = [
  "stv4-topic-band--violet",
  "stv4-topic-band--cyan",
  "stv4-topic-band--orange",
  "stv4-topic-band--yellow",
] as const;

const CAT_VARIANTS: MiniCatVariant[] = [
  "catemy",
  "orange",
  "yellow",
  "blue",
  "black",
  "pinkpatch",
];

export function StudentTopicsPageV4() {
  const { subjectId = "" } = useParams();
  const location = useLocation();
  const query = useSubjectOutline(subjectId);
  const [collapsedTopicIds, setCollapsedTopicIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const targetId = location.hash.replace(/^#/, "");
    if (!targetId || !query.data?.length) return;
    if (!query.data.some((topic) => topic.id === targetId)) return;

    setCollapsedTopicIds((current) => {
      if (!current.has(targetId)) return current;
      const next = new Set(current);
      next.delete(targetId);
      return next;
    });

    const frame = window.requestAnimationFrame(() => {
      const element = document.getElementById(targetId);
      element?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, query.data]);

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
    <div className="stv4-page">
      {/* 1. HERO STRIP */}
      <section className="stv4-hero-wrap">
        <div className="stv4-container">
          <nav className="stv4-breadcrumb" aria-label="Đường dẫn">
            <Link to="/student">Trang chủ</Link>
            <span aria-hidden="true">/</span>
            <Link to="/student/grades">Khối lớp</Link>
            <span aria-hidden="true">/</span>
            <span>Chủ đề học tập</span>
          </nav>

          <div className="stv4-hero">
            <div className="stv4-hero-copy">
              <h1 className="stv4-hero-heading">
                <span className="shv4-sticker shv4-sticker--green">Chủ đề</span>
                <span className="shv4-sticker shv4-sticker--yellow">học tập</span>
              </h1>
            </div>
            <CatemyExploreSvg className="stv4-hero-cat" />
          </div>
        </div>
      </section>

      {/* 2. VIBRANT FULL-WIDTH TOPIC BANDS */}
      {query.isLoading ? (
        <div className="stv4-container" style={{ paddingBottom: 40 }}>
          <LoadingState />
        </div>
      ) : query.error ? (
        <div className="stv4-container" style={{ paddingBottom: 40 }}>
          <ErrorState
            message={
              query.error instanceof Error
                ? query.error.message
                : "Không tải được danh sách chủ đề."
            }
          />
        </div>
      ) : query.data?.length ? (
        <div className="stv4-topic-list">
          {query.data.map((topic, topicIndex) => {
            const isOpen = !collapsedTopicIds.has(topic.id);
            const panelId = `topic-panel-${topic.id}`;
            const bandTheme = BAND_THEMES[topicIndex % BAND_THEMES.length];
            const topicCat = CAT_VARIANTS[topicIndex % CAT_VARIANTS.length];

            return (
              <section
                key={topic.id}
                id={topic.id}
                className={`stv4-topic-band ${bandTheme}`}
              >
                <div className="stv4-container">
                  <button
                    className="stv4-topic-toggle"
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleTopic(topic.id)}
                  >
                    <span className="stv4-topic-toggle-left">
                      <CatemyMiniCatSvg variant={topicCat} className="stv4-topic-cat" />
                      <span>
                        <span className="stv4-topic-kicker">Chủ đề {topicIndex + 1}</span>
                        <strong className="stv4-topic-name">{topic.name}</strong>
                      </span>
                    </span>
                    <span className="stv4-topic-toggle-right">
                      <span className="stv4-topic-count">{topic.lessons.length} bài</span>
                      {isOpen ? (
                        <ChevronUp aria-hidden="true" size={24} />
                      ) : (
                        <ChevronDown aria-hidden="true" size={24} />
                      )}
                    </span>
                  </button>

                  {isOpen ? (
                    <div className="stv4-lesson-grid" id={panelId}>
                      {topic.lessons.map((lesson, lessonIndex) => {
                        const lessonCat =
                          CAT_VARIANTS[(topicIndex + lessonIndex + 1) % CAT_VARIANTS.length];
                        return (
                          <article className="stv4-lesson-card" key={lesson.id}>
                            <div className="stv4-lesson-top">
                              <CatemyMiniCatSvg variant={lessonCat} className="stv4-lesson-cat" />
                              <div className="stv4-lesson-badges">
                                <span className="stv4-lesson-num">Bài {lessonIndex + 1}</span>
                                <span className="stv4-lesson-time">{lesson.minutes} phút</span>
                              </div>
                            </div>

                            <h2 className="stv4-lesson-title">{lesson.title}</h2>

                            <Link
                              className="shv4-btn shv4-btn--yellow shv4-btn--sm stv4-lesson-cta"
                              to={`/student/lessons/${lesson.id}`}
                            >
                              <span>Vào bài học</span>
                              <ArrowRight aria-hidden="true" size={17} />
                            </Link>
                          </article>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="stv4-container" style={{ paddingBottom: 40 }}>
          <EmptyState message="Chủ đề đang được chuẩn bị." />
        </div>
      )}

      {/* 3. FOOTER */}
      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}
