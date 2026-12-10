import { afterEach, describe, expect, it, vi } from "vitest";
import * as client from "../../../api/client";
import { aiTutorApi } from "./aiTutorApi";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("aiTutorApi", () => {
  it("passes plain object body to api() without double JSON.stringify", async () => {
    const spy = vi.spyOn(client, "api").mockResolvedValue({
      outcome: "AI_HINT_GENERATED",
      responseType: "GUIDING_QUESTION",
      supportLevel: 1,
      message: "Em thử đếm từng quả táo nhé!",
      requiresStudentResponse: true,
      quickReplies: ["Em đếm lại nhé"],
      usedTurns: 1,
      maxTurns: 6,
      sessionStatus: "ACTIVE",
      interaction: null,
    });

    await aiTutorApi.interact("attempt-50", {
      requestType: "HINT_REQUEST",
      studentMessage: "Giúp em",
    });

    expect(spy).toHaveBeenCalledWith(
      "/learning/practice/runs/attempt-50/ai-tutor/interact",
      expect.objectContaining({
        source: "real",
        method: "POST",
        body: {
          requestType: "HINT_REQUEST",
          studentMessage: "Giúp em",
        },
      }),
    );
  });
});
