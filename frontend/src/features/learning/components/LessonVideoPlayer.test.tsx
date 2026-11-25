import { expect, it } from "vitest";
import { safeYouTubeEmbed } from "./LessonVideoPlayer";

it("only creates an embed URL from a valid YouTube video id", () => {
  expect(safeYouTubeEmbed("dQw4w9WgXcQ")).toContain(
    "youtube-nocookie.com/embed",
  );
  expect(safeYouTubeEmbed("https://untrusted.example/video")).toBeNull();
});
