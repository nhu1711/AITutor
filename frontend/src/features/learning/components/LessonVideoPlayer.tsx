import { AlertCircle, ArrowLeft, PlayCircle } from "lucide-react";
import { Link } from "react-router-dom";
import type { LessonVideo } from "../../../types/learning";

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
        className="learning-empty-state"
        aria-labelledby="video-empty-title"
      >
        <PlayCircle aria-hidden="true" size={42} />
        <h1 id="video-empty-title">Bài giảng chưa có nội dung</h1>
        <p>Không sao cả — em vẫn có thể luyện đếm các đồ vật ngay bây giờ.</p>
        <div className="learning-actions">
          <Link className="button secondary" to={backTo}>
            <ArrowLeft aria-hidden="true" size={18} />
            Quay lại bài học
          </Link>
          <Link className="button" to={practiceTo}>
            Đi tới luyện tập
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
      <section className="learning-empty-state" role="alert">
        <AlertCircle aria-hidden="true" size={42} />
        <h1>Không thể mở bài giảng</h1>
        <p>
          Nguồn video chưa hợp lệ. Em có thể quay lại bài học hoặc luyện tập
          trước.
        </p>
        <Link className="button secondary" to={backTo}>
          Quay lại bài học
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
