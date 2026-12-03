export type LearningSource = "real" | "mock";
type Entity = "exercise" | "assessment" | "session" | "practice-run" | "assessment-attempt";

// Activation is explicit. Unknown lessons and skills stay mock in development;
// production refuses unavailable mock content rather than contacting a mock server.
const realLessons = new Set(["lesson-num-count", "lesson-num-read", "lesson-num-write", "lesson-num-order", ...Array.from({ length: 12 }, (_, i) => `lesson-num-${String(i + 5).padStart(2, "0")}`), ...Array.from({ length: 9 }, (_, i) => `lesson-ops-${String(i + 1).padStart(2, "0")}`)]);
const realSkills = new Set([...Array.from({ length: 16 }, (_, i) => `skill-num-${String(i + 1).padStart(2, "0")}`), ...Array.from({ length: 9 }, (_, i) => `skill-ops-${String(i + 1).padStart(2, "0")}`)]);
// v4 invalidates mock bindings when OPS-01–09 become database-backed.
const prefix = "catemy-learning-source-v4:";
const memory = new Map<string, LearningSource>();

export function lessonSource(id: string): LearningSource {
  return realLessons.has(id) && (import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real") ? "real" : "mock";
}
export function skillSource(id: string): LearningSource {
  return realSkills.has(id) && (import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real") ? "real" : "mock";
}
export function catalogSource(): LearningSource {
  return import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real" ? "real" : "mock";
}
function key(kind: Entity, id: string) { return `${prefix}${kind}:${id}`; }
export function rememberSource(kind: Entity, id: string, source: LearningSource) {
  if (!id) throw new Error("Không thể xác định nguồn bài học.");
  const k = key(kind, id);
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(k); } catch { /* storage may be disabled */ }
  const old = memory.get(k) ?? saved;
  if (old && old !== source) throw new Error("Nguồn dữ liệu bài học bị trùng. Vui lòng tải lại bài học.");
  memory.set(k, source);
  try { sessionStorage.setItem(k, source); } catch { /* session remains usable in memory */ }
}
export function boundSource(kind: Entity, id: string): LearningSource {
  const k = key(kind, id);
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(k); } catch { /* storage may be disabled */ }
  const source = memory.get(k) ?? saved;
  if (source !== "real" && source !== "mock") throw new Error("Không xác định được nguồn bài học. Vui lòng mở lại bài học.");
  return source;
}
