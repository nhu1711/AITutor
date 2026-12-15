import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardList,
  Compass,
  Play,
  Sparkles,
  Star,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../app/auth";
import {
  CatemyAvatarSvg,
  CatemyExploreSvg,
  CatemyHeroSceneSvg,
} from "../../../components/ui/CatemyMascot";
import { studentAssignmentApi } from "../../assignments/api/studentAssignmentApi";
import { studentProfileApi } from "../../student-profile/api";
import { useSubjectOutline } from "../hooks/useLearning";
import "./studentHomeV4.css";

const isRealApi = import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real";

const FALLBACK_TOPICS = [
  { id: "t-count", label: "Đếm số", to: "/student/subjects/subject-math-1/topics" },
  { id: "t-compare", label: "So sánh", to: "/student/subjects/subject-math-1/topics" },
  { id: "t-add", label: "Phép cộng", to: "/student/subjects/subject-math-1/topics" },
  { id: "t-sub", label: "Phép trừ", to: "/student/subjects/subject-math-1/topics" },
  { id: "t-geo", label: "Số đến 100", to: "/student/subjects/subject-math-1/topics" },
];

const CARD_PALETTES = [
  { bg: "#00d67d", kind: "count" },
  { bg: "#ff3d00", kind: "compare" },
  { bg: "#6c8cff", kind: "add" },
  { bg: "#ff477e", kind: "sub" },
  { bg: "#00c4d4", kind: "shapes" },
] as const;

function TopicCardArt({ kind }: { kind: (typeof CARD_PALETTES)[number]["kind"] }) {
  if (kind === "count") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <circle cx="52" cy="88" r="38" fill="#ffe600" />
        <g stroke="#ffe600" strokeWidth="5" strokeLinecap="round">
          <line x1="52" y1="38" x2="46" y2="10" />
          <line x1="82" y1="54" x2="108" y2="26" />
          <line x1="20" y1="58" x2="4" y2="34" />
          <line x1="94" y1="82" x2="128" y2="74" />
        </g>
        <g stroke="#7c00ff" strokeWidth="3" strokeLinecap="round">
          <line x1="58" y1="36" x2="54" y2="12" />
          <line x1="88" y1="58" x2="114" y2="32" />
        </g>
        <circle cx="145" cy="95" r="26" fill="#ff2e4c" />
        <circle cx="108" cy="120" r="22" fill="#ff2e4c" />
        <path d="M145 69 Q153 56 164 60" stroke="#14532d" strokeWidth="4" fill="none" />
        <text x="116" y="52" fill="#ffffff" fontSize="34" fontWeight="900">
          1 2 3
        </text>
      </svg>
    );
  }
  if (kind === "compare") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <path d="M110 15 Q160 40 190 120 L200 200 L95 200 Z" fill="#7c00ff" />
        <circle cx="62" cy="74" r="34" fill="#ffe01b" />
        <text x="48" y="88" fill="#1b2559" fontSize="42" fontWeight="900">
          &gt;
        </text>
        <circle cx="142" cy="78" r="30" fill="#00e5ff" />
        <text x="129" y="92" fill="#1b2559" fontSize="40" fontWeight="900">
          &lt;
        </text>
        <path
          d="M18 110 Q38 125 22 142"
          stroke="#ffe01b"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "add") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <rect x="24" y="86" width="38" height="38" rx="6" fill="#ffe01b" />
        <rect x="24" y="42" width="38" height="38" rx="6" fill="#ff85e1" />
        <text x="76" y="102" fill="#ffffff" fontSize="48" fontWeight="900">
          +
        </text>
        <rect x="124" y="64" width="44" height="44" rx="6" fill="#00e8a5" />
        <circle cx="164" cy="36" r="14" fill="#ff85e1" />
      </svg>
    );
  }
  if (kind === "sub") {
    return (
      <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
        <ellipse cx="64" cy="70" rx="28" ry="34" fill="#ffe01b" />
        <ellipse cx="128" cy="64" rx="26" ry="32" fill="#00e5ff" />
        <rect x="74" y="102" width="52" height="14" rx="7" fill="#ffffff" />
        <line x1="64" y1="104" x2="60" y2="144" stroke="#ffffff" strokeWidth="3" />
        <line x1="128" y1="96" x2="132" y2="140" stroke="#ffffff" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className="shv4-tate-svg" aria-hidden="true">
      <polygon points="62,28 106,110 18,110" fill="#ffe01b" />
      <circle cx="144" cy="62" r="32" fill="#ff3d00" />
      <rect
        x="108"
        y="88"
        width="48"
        height="48"
        rx="6"
        fill="#7c00ff"
        transform="rotate(12 132 112)"
      />
    </svg>
  );
}

function shortTopicLabel(title: string) {
  const cleaned = title.replace(/^Chủ đề\s*\d+\s*[:.-]?\s*/i, "").trim();
  return cleaned.length > 22 ? `${cleaned.slice(0, 20)}…` : cleaned;
}

export function StudentHomePageV4() {
  const { profile } = useAuth();
  const outlineQuery = useSubjectOutline("subject-math-1");

  const assignmentsQuery = useQuery({
    queryKey: ["student-home-v4", "assignments", profile?.id ?? "guest"],
    queryFn: studentAssignmentApi.list,
    enabled: isRealApi,
    retry: false,
  });

  const skillsQuery = useQuery({
    queryKey: ["student-home-v4", "skills", profile?.id ?? "guest"],
    queryFn: studentProfileApi.skills,
    enabled: isRealApi,
    retry: false,
  });

  const outlineTopics = outlineQuery.data ?? [];
  const topicCards =
    outlineTopics.length > 0
      ? outlineTopics.slice(0, 5).map((topic) => ({
          id: topic.id,
          label: shortTopicLabel(topic.name),
          to: `/student/subjects/subject-math-1/topics#${topic.id}`,
        }))
      : FALLBACK_TOPICS;

  const adventureLessons = outlineTopics.flatMap((topic) => topic.lessons).slice(0, 5);

  const assignments = assignmentsQuery.data ?? [];
  const activeAssignments = assignments.filter((item) => item.status !== "COMPLETED");
  const featuredAssignment = activeAssignments[0] ?? assignments[0] ?? null;
  const secondaryAssignments = (activeAssignments.length > 1
    ? activeAssignments.slice(1, 3)
    : assignments.filter((a) => a.id !== featuredAssignment?.id).slice(0, 2));

  const skills = skillsQuery.data ?? [];
  const masteredCount = skills.filter((s) => s.recordedMastery === "MASTERED").length;
  const inProgressCount = skills.filter(
    (s) =>
      s.recordedMastery === "DEVELOPING" ||
      s.recordedMastery === "NEARLY_MASTERED" ||
      s.inProgress,
  ).length;
  const totalSkillsCount = skills.length;
  const earnedStars = masteredCount * 20 + inProgressCount * 10;

  return (
    <div className="student-home-v4">
      {/* 1. HERO BANNER */}
      <section className="shv4-hero-wrap" aria-label="Chào mừng đến Catemy">
        <div className="shv4-container">
          <div className="shv4-hero">
            <div className="shv4-hero-art">
              <CatemyHeroSceneSvg className="shv4-hero-svg" />
            </div>

            <div className="shv4-hero-body">
              <h1 className="shv4-sticker-stack">
                <span>
                  <span className="shv4-sticker shv4-sticker--green">Trải nghiệm</span>
                </span>
                <span className="shv4-sticker-row">
                  <span className="shv4-sticker shv4-sticker--yellow">thật vui</span>
                  <span className="shv4-sticker shv4-sticker--sky">cùng Catemy</span>
                </span>
              </h1>
              <div className="shv4-hero-actions">
                <Link className="shv4-btn shv4-btn--yellow" to="/student/grades">
                  <Play aria-hidden="true" size={18} />
                  <span>Bắt đầu học</span>
                </Link>
                <Link className="shv4-btn shv4-btn--white" to="/student/assignments">
                  <ClipboardList aria-hidden="true" size={18} />
                  <span>Bài được giao</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BAND 1: CHỦ ĐỀ CỦA EM */}
      <section className="shv4-band shv4-band--violet" aria-labelledby="shv4-topics-heading">
        <div className="shv4-container">
          <div className="shv4-band-head">
            <h2 id="shv4-topics-heading" className="shv4-band-title">
              Chủ đề của em
            </h2>
            <div className="shv4-band-underline" aria-hidden="true" />
          </div>

          <div className="shv4-topic-grid">
            {topicCards.map((topic, index) => {
              const palette = CARD_PALETTES[index % CARD_PALETTES.length];
              return (
                <Link
                  key={topic.id}
                  to={topic.to}
                  className="shv4-tate-card"
                  style={{ backgroundColor: palette.bg }}
                >
                  <TopicCardArt kind={palette.kind} />
                  <span className="shv4-tate-pill">
                    <Sparkles aria-hidden="true" size={14} />
                    <span>{topic.label}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. BAND 2: BÀI ĐƯỢC GIAO HÔM NAY */}
      <section className="shv4-band shv4-band--cyan" aria-labelledby="shv4-assigned-heading">
        <div className="shv4-container">
          <div className="shv4-band-head">
            <h2 id="shv4-assigned-heading" className="shv4-band-title">
              Bài được giao hôm nay
            </h2>
            <div className="shv4-band-underline" aria-hidden="true" />
          </div>

          {featuredAssignment ? (
            <>
              <article className="shv4-split-card">
                <div className="shv4-split-left">
                  <div>
                    <span className="shv4-chip">
                      {featuredAssignment.kind === "ASSESSMENT"
                        ? "Bài kiểm tra"
                        : "Bài luyện tập"}
                    </span>
                    <h3 className="shv4-split-title" style={{ marginTop: 10 }}>
                      {featuredAssignment.title}
                    </h3>
                    <p className="shv4-split-desc" style={{ marginTop: 6 }}>
                      {featuredAssignment.classroomName}
                      {featuredAssignment.dueAt
                        ? ` · Hạn nộp: ${new Date(featuredAssignment.dueAt).toLocaleDateString("vi-VN")}`
                        : ""}
                    </p>
                  </div>
                  <div style={{ display: "grid", gap: 12 }}>
                    <div className="shv4-progress-track" aria-hidden="true">
                      <div
                        className="shv4-progress-fill"
                        style={{
                          width: `${
                            featuredAssignment.status === "COMPLETED"
                              ? 100
                              : featuredAssignment.status === "IN_PROGRESS"
                                ? 50
                                : 15
                          }%`,
                        }}
                      />
                    </div>
                    <div>
                      <Link
                        className="shv4-btn shv4-btn--yellow"
                        to={
                          featuredAssignment.kind === "ASSESSMENT"
                            ? `/student/assignments/${featuredAssignment.id}/assessment`
                            : `/student/assignments/${featuredAssignment.id}/practice`
                        }
                      >
                        <Play aria-hidden="true" size={18} />
                        <span>Làm bài ngay</span>
                      </Link>
                    </div>
                  </div>
                </div>
                <div className="shv4-split-right">
                  <BookOpen aria-hidden="true" size={44} color="#ffe01b" />
                  <div className="shv4-split-numbers">1 · 2 · 3 · 4 · 5</div>
                  <span className="shv4-split-badge">
                    {featuredAssignment.status === "COMPLETED"
                      ? "ĐÃ HOÀN THÀNH"
                      : featuredAssignment.status === "IN_PROGRESS"
                        ? "ĐANG THỰC HIỆN"
                        : "SẴN SÀNG LÀM BÀI"}
                  </span>
                </div>
              </article>

              {secondaryAssignments.length > 0 ? (
                <div className="shv4-assign-grid">
                  {secondaryAssignments.map((item, idx) => (
                    <article
                      key={item.id}
                      className={`shv4-assign-card ${idx % 2 === 1 ? "shv4-assign-card--violet" : ""}`}
                    >
                      <div className="shv4-assign-meta">
                        <span className="shv4-assign-tag">
                          {item.kind === "ASSESSMENT" ? "Kiểm tra" : "Luyện tập"}
                        </span>
                        <h4 className="shv4-assign-name">{item.title}</h4>
                      </div>
                      <Link
                        className="shv4-btn shv4-btn--yellow shv4-btn--sm"
                        to={
                          item.kind === "ASSESSMENT"
                            ? `/student/assignments/${item.id}/assessment`
                            : `/student/assignments/${item.id}/practice`
                        }
                      >
                        Làm bài
                      </Link>
                    </article>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <article className="shv4-split-card">
              <div className="shv4-split-left">
                <div>
                  <span className="shv4-chip">Tự học mỗi ngày</span>
                  <h3 className="shv4-split-title" style={{ marginTop: 10 }}>
                    Hôm nay chưa có bài giao mới
                  </h3>
                  <p className="shv4-split-desc" style={{ marginTop: 6 }}>
                    Em có thể mở ngay các chủ đề Toán lớp 1 để tự luyện tập cùng gia sư AI Catemy nhé!
                  </p>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <Link
                    className="shv4-btn shv4-btn--yellow"
                    to="/student/subjects/subject-math-1/topics"
                  >
                    <BookOpen aria-hidden="true" size={18} />
                    <span>Vào học bài</span>
                  </Link>
                  <Link className="shv4-btn shv4-btn--white" to="/student/assignments">
                    <span>Xem tất cả bài giao</span>
                  </Link>
                </div>
              </div>
              <div className="shv4-split-right">
                <Sparkles aria-hidden="true" size={44} color="#ffe01b" />
                <div className="shv4-split-numbers">1 · 2 · 3 · 4 · 5</div>
                <span className="shv4-split-badge">SẴN SÀNG KHÁM PHÁ</span>
              </div>
            </article>
          )}
        </div>
      </section>

      {/* 4. BAND 3: PHIÊU LƯU CÙNG MÈO */}
      <section className="shv4-band shv4-band--orange" aria-labelledby="shv4-adventure-heading">
        <div className="shv4-container">
          <div className="shv4-band-head">
            <h2 id="shv4-adventure-heading" className="shv4-band-title">
              Phiêu lưu cùng mèo
            </h2>
            <div className="shv4-band-underline" aria-hidden="true" />
          </div>

          <div className="shv4-adventure-box">
            <div className="shv4-adventure-lead">
              <CatemyExploreSvg className="shv4-adventure-cat" />
              <div>
                <span className="shv4-adventure-kicker">
                  <Compass aria-hidden="true" size={13} style={{ display: "inline", marginRight: 4 }} />
                  LỘ TRÌNH TOÁN LỚP 1
                </span>
                <h3 className="shv4-adventure-title">
                  {adventureLessons[0]?.title ?? "Cùng khám phá các bài học Toán lớp 1"}
                </h3>
                <p className="shv4-adventure-sub">
                  Chọn một chặng bên cạnh để bắt đầu học và luyện tập cùng Catemy!
                </p>
              </div>
            </div>

            <div className="shv4-stones" aria-label="Các chặng bài học">
              {(adventureLessons.length > 0
                ? adventureLessons
                : Array.from({ length: 5 }, (_, i) => ({
                    id: `fallback-${i + 1}`,
                    title: `Bài ${i + 1}`,
                  }))
              ).map((lesson, idx) => {
                const to = lesson.id.startsWith("fallback-")
                  ? "/student/subjects/subject-math-1/topics"
                  : `/student/lessons/${lesson.id}`;
                return (
                  <Link
                    key={lesson.id}
                    to={to}
                    title={lesson.title}
                    aria-label={`Chặng ${idx + 1}: ${lesson.title}`}
                    className={`shv4-stone ${idx === 0 ? "shv4-stone--current" : ""}`}
                  >
                    {idx === 0 ? (
                      <span>{idx + 1}</span>
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </Link>
                );
              })}
              <Link
                className="shv4-btn shv4-btn--white shv4-btn--sm"
                to="/student/subjects/subject-math-1/topics"
              >
                <span>Xem hết</span>
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. BAND 4: TIẾN ĐỘ CỦA EM */}
      <section className="shv4-band shv4-band--yellow" aria-labelledby="shv4-progress-heading">
        <div className="shv4-container">
          <div className="shv4-band-head">
            <h2 id="shv4-progress-heading" className="shv4-band-title">
              Tiến độ của em
            </h2>
            <div className="shv4-band-underline" aria-hidden="true" />
          </div>

          <div className="shv4-stats-grid">
            <Link className="shv4-stat-tile" to="/student/profile/progress">
              <div className="shv4-stat-val">
                <Star
                  aria-hidden="true"
                  size={24}
                  fill="#ffe01b"
                  color="#1b2559"
                  style={{ display: "inline", verticalAlign: "-4px", marginRight: 6 }}
                />
                {earnedStars}
              </div>
              <div className="shv4-stat-label">Sao học tập</div>
            </Link>

            <Link className="shv4-stat-tile" to="/student/profile/progress">
              <div className="shv4-stat-val shv4-stat-val--emerald">
                <Check
                  aria-hidden="true"
                  size={24}
                  style={{ display: "inline", verticalAlign: "-4px", marginRight: 4 }}
                />
                {masteredCount}
              </div>
              <div className="shv4-stat-label">Kỹ năng thành thạo</div>
            </Link>

            <Link className="shv4-stat-tile" to="/student/profile/progress">
              <div className="shv4-stat-val shv4-stat-val--blue">{inProgressCount}</div>
              <div className="shv4-stat-label">Kỹ năng đang luyện</div>
            </Link>

            <Link className="shv4-stat-tile" to="/student/profile/results">
              <div className="shv4-stat-val shv4-stat-val--orange">
                {totalSkillsCount > 0 ? totalSkillsCount : outlineTopics.length || 5}
              </div>
              <div className="shv4-stat-label">
                {totalSkillsCount > 0 ? "Kỹ năng Toán lớp 1" : "Chủ đề Toán lớp 1"}
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 6. FOOTER */}
      <footer className="shv4-footer">
        <CatemyAvatarSvg className="shv4-footer-avatar" aria-hidden="true" />
        <span>Catemy · Nền tảng học tập và cá nhân hóa cùng AI Tutor</span>
      </footer>
    </div>
  );
}
