import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import type { LessonVideo } from "../../../types/learning";
import { CatemyExploreSvg, CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";

function safeYouTubeEmbed(videoId: string) {
  return /^[a-zA-Z0-9_-]{11}$/.test(videoId)
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : null;
}

export function LessonVideoPlayer({
  video,
  backTo,
  practiceTo,
}: {
  video: LessonVideo;
  backTo: string;
  practiceTo: string;
}) {
  if (video.kind === "NONE") {
    return (
      <section
        className="learning-empty-state is-v4"
        aria-labelledby="video-empty-title"
      >
        <CatemyExploreSvg className="learn-v4-empty-cat" />
        <h1 id="video-empty-title">Bài giảng chưa có nội dung</h1>
        <p>Không sao cả — em vẫn có thể luyện tập ngay bây giờ.</p>
        <div className="learning-actions">
          <Link className="shv4-btn shv4-btn--white shv4-btn--sm" to={backTo}>
            <ArrowLeft aria-hidden="true" size={18} />
            <span>Quay lại bài học</span>
          </Link>
          <Link className="shv4-btn shv4-btn--yellow shv4-btn--sm" to={practiceTo}>
            <span>Đi tới luyện tập</span>
          </Link>
        </div>
      </section>
    );
  }

  if (video.kind === "LOCAL") {
    return (
      <video className="lesson-video" controls preload="metadata">
        <source src={video.src} />
        {video.captionsSrc ? (
          <track
            kind="captions"
            src={video.captionsSrc}
            srcLang="vi"
            label="Tiếng Việt"
            default
          />
        ) : null}
        Trình duyệt của em chưa hỗ trợ phát video.
      </video>
    );
  }

  const embedUrl = safeYouTubeEmbed(video.videoId);
  if (!embedUrl) {
    return (
      <section className="learning-empty-state is-v4" role="alert">
        <CatemyMiniCatSvg variant="orange" className="learn-v4-error-cat" />
        <h1>Không thể mở bài giảng</h1>
        <p>
          Nguồn video chưa hợp lệ. Em có thể quay lại bài học hoặc luyện tập
          trước.
        </p>
        <Link className="shv4-btn shv4-btn--white shv4-btn--sm" to={backTo}>
          <span>Quay lại bài học</span>
        </Link>
      </section>
    );
  }

  return (
    <div className="lesson-video-frame">
      <iframe
        src={embedUrl}
        title={video.title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}

export { safeYouTubeEmbed };
