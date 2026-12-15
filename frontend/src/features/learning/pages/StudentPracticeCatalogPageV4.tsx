import { useMemo, useState } from "react";
import { ArrowRight, Play, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  CatemyAvatarSvg,
  CatemyExploreSvg,
  CatemyMiniCatSvg,
  type MiniCatVariant,
} from "../../../components/ui/CatemyMascot";
import { EmptyState, ErrorState, LoadingState } from "../../../components/ui/States";
import type { MasteryLevel, PracticeCatalogStatus } from "../../../types/learning";
import { useGrades, usePracticeCatalog, useSubjects } from "../hooks/useLearning";
import "./studentHomeV4.css";
import "./studentPracticeV4.css";

const MASTERY_LABELS: Record<MasteryLevel, string> = {
  MASTERED: "Đã thành thạo",
  NEARLY_MASTERED: "Gần thành thạo",
  DEVELOPING: "Đang phát triển",
  NOT_STARTED: "Chưa đánh giá",
};

const CAT_VARIANTS: MiniCatVariant[] = [
  "orange",
  "catemy",
  "yellow",
  "blue",
  "black",
  "pinkpatch",
];

type StatusFilter = "ALL" | PracticeCatalogStatus;

export function StudentPracticeCatalogPageV4() {
  const { subjectId: routeSubjectId } = useParams();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [topicFilter, setTopicFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const gradesQuery = useGrades();
  const defaultGradeId = gradesQuery.data?.[0]?.id ?? "";
  const subjectsQuery = useSubjects(routeSubjectId ? "" : defaultGradeId);
  const resolvedSubjectId = routeSubjectId || subjectsQuery.data?.[0]?.id || "";

  const catalogQuery = usePracticeCatalog(resolvedSubjectId);
  const items = useMemo(() => catalogQuery.data ?? [], [catalogQuery.data]);

  const topicOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (!map.has(item.topicId)) map.set(item.topicId, item.topicName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [items]);

  const counts = useMemo(
    () => ({
      ALL: items.length,
      NOT_STARTED: items.filter((i) => i.status === "NOT_STARTED").length,
      IN_PROGRESS: items.filter((i) => i.status === "IN_PROGRESS").length,
      COMPLETED: items.filter((i) => i.status === "COMPLETED").length,
    }),
    [items],
  );

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (topicFilter !== "ALL" && item.topicId !== topicFilter) return false;
      if (
        keyword &&
        !item.lessonTitle.toLowerCase().includes(keyword) &&
        !item.topicName.toLowerCase().includes(keyword) &&
        !item.skillName.toLowerCase().includes(keyword)
      ) {
        return false;
      }
      return true;
    });
  }, [items, statusFilter, topicFilter, searchQuery]);

  const hasActiveFilter =
    statusFilter !== "ALL" || topicFilter !== "ALL" || searchQuery.trim().length > 0;

  const isLoading =
    (!routeSubjectId && (gradesQuery.isLoading || subjectsQuery.isLoading)) ||
    catalogQuery.isLoading;
  const error = gradesQuery.error || subjectsQuery.error || catalogQuery.error;

  return (
    <div className="spv4-page">
      {/* 1. HERO STRIP */}
      <section className="spv4-hero-wrap">
        <div className="spv4-container">
          <div className="spv4-hero">
            <div className="spv4-hero-copy">
              <h1 className="spv4-hero-heading">
                <span className="shv4-sticker shv4-sticker--yellow">Kho</span>
                <span className="shv4-sticker shv4-sticker--sky">Luyện tập</span>
              </h1>
              <div className="spv4-hero-stats">
                <span className="spv4-hero-pill">{counts.ALL} bộ bài luyện tập</span>
                <span className="spv4-hero-pill">Đã xong: {counts.COMPLETED}</span>
              </div>
            </div>
            <CatemyExploreSvg className="spv4-hero-cat" />
          </div>
        </div>
      </section>

      {/* 2. FILTER + PRACTICE CATALOG BAND */}
      <section className="spv4-band" aria-label="Danh sách bài luyện tập">
        <div className="spv4-container">
          {isLoading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState
              message={
                error instanceof Error
                  ? error.message
                  : "Không tải được kho bài luyện tập."
              }
            />
          ) : items.length === 0 ? (
            <EmptyState message="Chưa có bài luyện tập nào cho môn học này." />
          ) : (
            <>
              <div className="spv4-toolbar" role="search" aria-label="Lọc và tìm bài luyện tập">
                <div className="spv4-segmented" role="group" aria-label="Lọc theo trạng thái">
                  {(
                    [
                      ["ALL", `Tất cả`, counts.ALL],
                      ["NOT_STARTED", `Chưa làm`, counts.NOT_STARTED],
                      ["IN_PROGRESS", `Đang luyện`, counts.IN_PROGRESS],
                      ["COMPLETED", `Đã xong`, counts.COMPLETED],
                    ] as Array<[StatusFilter, string, number]>
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      className={`spv4-seg-btn ${statusFilter === key ? "is-active" : ""}`}
                      aria-pressed={statusFilter === key}
                      onClick={() => setStatusFilter(key)}
                    >
                      <span>{label}</span>
                      <span className="spv4-seg-count">{count}</span>
                    </button>
                  ))}
                </div>

                <div className="spv4-toolbar-controls">
                  {topicOptions.length > 1 ? (
                    <label className="spv4-select-wrap">
                      <SlidersHorizontal aria-hidden="true" size={16} />
                      <select
                        className="spv4-select"
                        aria-label="Lọc theo chủ đề"
                        value={topicFilter}
                        onChange={(e) => setTopicFilter(e.target.value)}
                      >
                        <option value="ALL">Tất cả chủ đề</option>
                        {topicOptions.map((topic) => (
                          <option key={topic.id} value={topic.id}>
                            {topic.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <label className="spv4-search-wrap">
                    <Search aria-hidden="true" size={16} />
                    <input
                      type="search"
                      className="spv4-search-input"
                      placeholder="Tìm bài luyện tập..."
                      aria-label="Tìm bài luyện tập"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        className="spv4-search-clear"
                        aria-label="Xóa từ khóa"
                        onClick={() => setSearchQuery("")}
                      >
                        <X aria-hidden="true" size={15} />
                      </button>
                    ) : null}
                  </label>

                  {hasActiveFilter ? (
                    <button
                      type="button"
                      className="spv4-reset-btn"
                      onClick={() => {
                        setStatusFilter("ALL");
                        setTopicFilter("ALL");
                        setSearchQuery("");
                      }}
                    >
                      Đặt lại
                    </button>
                  ) : null}
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <EmptyState message="Không có bài luyện tập nào khớp bộ lọc hiện tại." />
              ) : (
                <div className="spv4-grid">
                  {filteredItems.map((item, idx) => {
                    const pct =
                      item.exerciseCount > 0
                        ? Math.round((item.completedCount / item.exerciseCount) * 100)
                        : 0;
                    const statusClass =
                      item.status === "COMPLETED"
                        ? "spv4-status--done"
                        : item.status === "IN_PROGRESS"
                          ? "spv4-status--active"
                          : "spv4-status--new";
                    const statusText =
                      item.status === "COMPLETED"
                        ? "Đã xong"
                        : item.status === "IN_PROGRESS"
                          ? "Đang luyện"
                          : "Chưa làm";

                    return (
                      <article className="spv4-card" key={item.lessonId}>
                        <div className="spv4-card-top">
                          <CatemyMiniCatSvg
                            variant={CAT_VARIANTS[idx % CAT_VARIANTS.length]}
                            className="spv4-card-cat"
                          />
                          <div className="spv4-card-badges">
                            <span className={`spv4-status ${statusClass}`}>{statusText}</span>
                            <span className="spv4-topic-tag">{item.topicName}</span>
                          </div>
                        </div>

                        <h2 className="spv4-card-title">{item.lessonTitle}</h2>

                        <div className="spv4-progress">
                          <div className="spv4-progress-meta">
                            <span>
                              {item.completedCount}/{item.exerciseCount} câu
                            </span>
                            <span>{MASTERY_LABELS[item.masteryLevel]}</span>
                          </div>
                          <div className="spv4-progress-track" aria-hidden="true">
                            <div
                              className={`spv4-progress-fill ${
                                item.status === "COMPLETED" ? "is-done" : ""
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <Link
                          className="shv4-btn shv4-btn--yellow shv4-btn--sm spv4-card-cta"
                          to={`/student/lessons/${item.lessonId}/practice`}
                        >
                          {item.status === "COMPLETED" ? (
                            <>
                              <RotateCcw aria-hidden="true" size={16} />
                              <span>Luyện lại</span>
                            </>
                          ) : (
                            <>
                              <Play aria-hidden="true" size={16} />
                              <span>Luyện ngay</span>
                              <ArrowRight aria-hidden="true" size={16} />
                            </>
                          )}
                        </Link>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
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
