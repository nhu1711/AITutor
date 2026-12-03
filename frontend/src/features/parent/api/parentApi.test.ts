import { afterEach, expect, it, vi } from "vitest";
import { parentApi } from "./parentApi";

afterEach(() => vi.unstubAllGlobals());

it("validates parent link codes before sending them to the server", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  await expect(parentApi.link("invalid-code")).rejects.toThrow();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("rejects a malformed Parent API response at the transport boundary", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([
    { studentId: "7", fullName: "Student", gradeName: "Grade 1", linkedAt: "2026-12-03T10:00:00Z" },
  ]), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(parentApi.children()).rejects.toThrow();
  expect(fetchMock).toHaveBeenCalledOnce();
});
