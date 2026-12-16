import { useState } from "react";
import { ExternalLink, ImageOff, Volume2 } from "lucide-react";
import type { LessonVideo, MaterialComponent } from "../../../types/learning";
import { getInteractiveLessonByKey } from "../data/interactiveLessons";
import { safeYouTubeEmbed } from "./LessonVideoPlayer";

function safeMediaUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    (!lower.startsWith("https://") &&
      !lower.startsWith("http://") &&
      !trimmed.startsWith("/")) ||
    /\s/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function ImageBlock({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="lesson-material-fallback" role="status">
        <ImageOff aria-hidden="true" size={20} />
        <span>Không tải được hình minh họa{caption ? `: ${caption}` : "."}</span>
      </div>
    );
  }

  return (
    <figure className="lesson-material-figure">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
      />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function TtsBlock({ text }: { text: string }) {
  const canSpeak =
    typeof window !== "undefined" && "speechSynthesis" in window;

  function speak() {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "vi-VN";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="lesson-material-tts">
      <p>{text}</p>
      {canSpeak ? (
        <button
          type="button"
          className="button secondary lesson-material-tts-btn"
          onClick={speak}
        >
          <Volume2 aria-hidden="true" size={16} />
          Nghe đọc
        </button>
      ) : null}
    </div>
  );
}

function isPrimaryVideoComponent(
  component: MaterialComponent,
  primaryVideo?: LessonVideo,
): boolean {
  if (!primaryVideo || primaryVideo.kind === "NONE" || component.type !== "VIDEO") {
    return false;
  }
  const url = safeMediaUrl(component.url);
  return (
    (primaryVideo.kind === "YOUTUBE" && primaryVideo.videoId === component.youtubeId) ||
    (primaryVideo.kind === "LOCAL" && primaryVideo.src === url)
  );
}

export function findPrimaryVideoCaption(
  components: MaterialComponent[],
  primaryVideo?: LessonVideo,
): { text?: string; transcript?: string } | null {
  const match = components.find((c) => isPrimaryVideoComponent(c, primaryVideo));
  if (!match) return null;
  const text = match.text?.trim() || undefined;
  const transcript = match.transcript?.trim() || undefined;
  if (!text && !transcript) return null;
  return { text, transcript };
}

export function hasRenderableMaterialContent(
  components: MaterialComponent[],
  primaryVideo?: LessonVideo,
): boolean {
  let skippedPrimary = false;
  return components.some((component) => {
    if (!skippedPrimary && isPrimaryVideoComponent(component, primaryVideo)) {
      skippedPrimary = true;
      return false;
    }
    if (
      component.type === "INTERACTIVE" &&
      getInteractiveLessonByKey(component.url)
    ) {
      return false;
    }
    if (component.text && component.text.trim()) return true;
    if (component.transcript && component.transcript.trim()) return true;
    if (component.youtubeId && safeYouTubeEmbed(component.youtubeId)) return true;
    if (safeMediaUrl(component.url)) return true;
    return false;
  });
}

export function LessonMaterialContent({
  components,
  primaryVideo,
}: {
  components: MaterialComponent[];
  primaryVideo: LessonVideo;
}) {
  let skippedPrimaryVideo = false;

  return (
    <div className="lesson-material-blocks">
      {components.map((component, index) => {
        const key = `${component.type}-${index}`;
        const url = safeMediaUrl(component.url);
        const ytEmbed = component.youtubeId
          ? safeYouTubeEmbed(component.youtubeId)
          : null;

        if (component.type === "VIDEO") {
          const matchesPrimary =
            !skippedPrimaryVideo && isPrimaryVideoComponent(component, primaryVideo);

          if (matchesPrimary) {
            skippedPrimaryVideo = true;
            return null;
          }

          if (ytEmbed) {
            return (
              <div key={key} className="lesson-material-media-block">
                <div className="lesson-video-frame">
                  <iframe
                    src={ytEmbed}
                    title={component.materialTitle || "Video bài giảng"}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {component.text ? <p>{component.text}</p> : null}
              </div>
            );
          }

          if (url) {
            return (
              <div key={key} className="lesson-material-media-block">
                <video className="lesson-video" controls preload="metadata">
                  <source src={url} type={component.mimeType || undefined} />
                  Trình duyệt của em chưa hỗ trợ phát video.
                </video>
                {component.text ? <p>{component.text}</p> : null}
              </div>
            );
          }

          return component.text ? <p key={key}>{component.text}</p> : null;
        }

        if (component.type === "IMAGE") {
          if (url) {
            return (
              <ImageBlock
                key={key}
                src={url}
                alt={component.altText || component.text || "Hình minh họa bài học"}
                caption={component.text || component.altText}
              />
            );
          }
          return component.text ? <p key={key}>{component.text}</p> : null;
        }

        if (component.type === "AUDIO") {
          if (!url && !component.text && !component.transcript) return null;
          return (
            <div key={key} className="lesson-material-audio">
              {component.text ? <p>{component.text}</p> : null}
              {url ? (
                <audio controls preload="metadata">
                  <source src={url} type={component.mimeType || undefined} />
                  Trình duyệt của em chưa hỗ trợ phát âm thanh.
                </audio>
              ) : null}
              {component.transcript ? (
                <p className="lesson-material-transcript">
                  <strong>Nội dung đọc:</strong> {component.transcript}
                </p>
              ) : null}
            </div>
          );
        }

        if (component.type === "TTS") {
          return component.text ? (
            <TtsBlock key={key} text={component.text} />
          ) : null;
        }

        if (component.type === "EMBED" || component.type === "INTERACTIVE") {
          if (
            component.type === "INTERACTIVE" &&
            getInteractiveLessonByKey(component.url)
          ) {
            return null;
          }
          const matchesPrimary =
            !skippedPrimaryVideo &&
            primaryVideo.kind === "YOUTUBE" &&
            primaryVideo.videoId === component.youtubeId;
          if (matchesPrimary) {
            skippedPrimaryVideo = true;
            return component.text ? <p key={key}>{component.text}</p> : null;
          }
          if (ytEmbed) {
            return (
              <div key={key} className="lesson-material-media-block">
                <div className="lesson-video-frame">
                  <iframe
                    src={ytEmbed}
                    title={component.materialTitle || "Nội dung nhúng"}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                {component.text ? <p>{component.text}</p> : null}
              </div>
            );
          }
          return (
            <div key={key} className="lesson-material-embed">
              {component.text ? <p>{component.text}</p> : null}
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button secondary"
                >
                  <ExternalLink aria-hidden="true" size={16} />
                  Mở học liệu tương tác
                </a>
              ) : null}
            </div>
          );
        }

        return component.text ? (
          <p key={key} className="lesson-material-text">
            {component.text}
          </p>
        ) : null;
      })}
    </div>
  );
}
