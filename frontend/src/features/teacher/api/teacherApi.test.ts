import { afterEach, expect, it, vi } from "vitest";
import { teacherApi } from "./teacherApi";

afterEach(() => vi.unstubAllGlobals());

it("rejects a malformed Teacher API response at the transport boundary", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(
    JSON.stringify({ classroomId: "not-an-id", students: [] }),
    { status: 200 },
  ));
  vi.stubGlobal("fetch", fetchMock);

  await expect(teacherApi.classProgress(3)).rejects.toThrow();
  expect(fetchMock).toHaveBeenCalledOnce();
});
