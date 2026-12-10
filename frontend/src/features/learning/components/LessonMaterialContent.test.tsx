import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  LessonMaterialContent,
  hasRenderableMaterialContent,
} from "./LessonMaterialContent";

describe("LessonMaterialContent", () => {
  it("renders approved IMAGE, AUDIO, TEXT, TTS, and secondary VIDEO components safely", () => {
    render(
      <LessonMaterialContent
        primaryVideo={{
          kind: "YOUTUBE",
          videoId: "dQw4w9WgXcQ",
          title: "Video chính",
        }}
        components={[
          {
            type: "VIDEO",
            youtubeId: "dQw4w9WgXcQ",
            text: "Xem video đếm số cùng Catemy.",
            transcript: "Một, hai, ba quả táo.",
          },
          {
            type: "IMAGE",
            url: "https://cdn.example.com/apples.png",
            altText: "Năm quả táo đỏ",
            text: "Hình 5 quả táo",
          },
          {
            type: "AUDIO",
            url: "/audio/count.mp3",
            text: "Nghe mẫu đếm",
            transcript: "Một đến năm",
          },
          {
            type: "TEXT",
            text: "Mỗi đồ vật chỉ đếm một lần nhé.",
          },
          {
            type: "TTS",
            text: "Em hãy chỉ tay vào từng quả táo.",
          },
        ]}
      />,
    );

    expect(screen.getByText("Xem video đếm số cùng Catemy.")).toBeInTheDocument();
    expect(screen.getByAltText("Năm quả táo đỏ")).toHaveAttribute(
      "src",
      "https://cdn.example.com/apples.png",
    );
    expect(screen.getByText("Nghe mẫu đếm")).toBeInTheDocument();
    expect(screen.getByText("Mỗi đồ vật chỉ đếm một lần nhé.")).toBeInTheDocument();
    expect(screen.getByText("Em hãy chỉ tay vào từng quả táo.")).toBeInTheDocument();
  });

  it("ignores unsafe javascript URLs and detects empty content", () => {
    expect(
      hasRenderableMaterialContent([
        { type: "IMAGE", url: "javascript:alert(1)" },
      ]),
    ).toBe(false);
    expect(
      hasRenderableMaterialContent([
        { type: "IMAGE", url: "https://cdn.example.com/a.png" },
      ]),
    ).toBe(true);
  });
});
