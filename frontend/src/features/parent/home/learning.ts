import type { ParentSkillProgress } from "../../../types/parent";
import { parentTitle } from "../pages/parentFormat";
import { skillTouched } from "./insights";

/** What a parent reads on a lesson card: one plain state, never a skill code or a mastery enum. */
export type LearnState = {
  key: "new" | "practice" | "help" | "growing" | "great";
  label: string;
  stars: 0 | 1 | 2 | 3;
};

/** Name the child sees in the Student area (the lesson), falling back to the skill name. */
export const lessonName = (skill: ParentSkillProgress) => parentTitle(skill.lessonTitle || skill.skillName);

export function learnState(skill: ParentSkillProgress): LearnState {
  if (skill.masteryLevel === "MASTERED") return { key: "great", label: "Con làm rất tốt", stars: 3 };
  if (skill.masteryLevel === "NEARLY_MASTERED") return { key: "growing", label: "Sắp giỏi rồi", stars: 2 };
  if (skill.masteryLevel === "DEVELOPING") return { key: "help", label: "Cần luyện thêm", stars: 1 };
  return skillTouched(skill)
    ? { key: "practice", label: skill.completedAssessments > 0 ? "Chờ có kết quả" : "Đang luyện tập", stars: 0 }
    : { key: "new", label: "Chưa học", stars: 0 };
}

/** One sentence about the child's results on this lesson (all of the child's work on it, not just the chosen days). */
export function lessonLine(skill: ParentSkillProgress) {
  const parts: string[] = [];
  if (skill.practiceAttempts) parts.push(`Luyện tập đúng ${skill.practiceCorrect}/${skill.practiceAttempts} lượt`);
  if (skill.latestAssessmentTotal !== null) parts.push(`Kiểm tra gần nhất ${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal} câu`);
  return parts.join(" · ") || "Chưa làm bài nào";
}

/** A short suggestion a parent can act on. */
export function parentTip(skill: ParentSkillProgress, name: string) {
  const state = learnState(skill);
  if (state.key === "help") return `Cùng ${name} luyện lại bài này vài phút mỗi ngày, rồi để con làm lại bài kiểm tra.`;
  if (state.key === "practice") return `${name} đã luyện nhưng chưa có kết quả bài kiểm tra. Khi con sẵn sàng, hãy nhắc con làm bài kiểm tra.`;
  if (state.key === "growing") return `${name} đã gần thành thạo. Thêm một vài lượt luyện tập là con sẽ vững bài này.`;
  if (state.key === "great") return `${name} đã nắm vững bài này. Hãy khen con nhé!`;
  return `${name} chưa học bài này.`;
}

export type TopicGroup = {
  /** Name as the parent reads it. */
  name: string;
  /** Name as stored (used to find the topic's picture). */
  raw: string;
  order: number;
  /** Lessons the child has started, and every lesson of the topic, both in lesson order. */
  started: ParentSkillProgress[];
  all: ParentSkillProgress[];
  total: number;
};

/** Topics in curriculum order, each with its lessons (and the ones the child has started). */
export function topicGroups(skills: ParentSkillProgress[]): TopicGroup[] {
  const map = new Map<string, TopicGroup>();
  for (const skill of skills) {
    const name = skill.topicName ? parentTitle(skill.topicName) : "Bài học khác";
    const group = map.get(name) ?? { name, raw: skill.topicName ?? "", order: skill.topicOrder ?? 9999, started: [], all: [], total: 0 };
    group.total += 1;
    group.all.push(skill);
    if (skillTouched(skill)) group.started.push(skill);
    group.order = Math.min(group.order, skill.topicOrder ?? 9999);
    map.set(name, group);
  }
  const lessonOrder = (skill: ParentSkillProgress) => skill.lessonOrder ?? 9999;
  const inOrder = (a: ParentSkillProgress, b: ParentSkillProgress) => lessonOrder(a) - lessonOrder(b) || a.skillCode.localeCompare(b.skillCode);
  return [...map.values()]
    .map((group) => ({ ...group, started: group.started.sort(inOrder), all: group.all.sort(inOrder) }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export type ArtKind = "count" | "compare" | "add" | "sub" | "shapes";
/** Same order as the topic cards of the Teacher library (Giảng dạy), so a topic has the same picture for teacher and parent. */
export const ART_KINDS: ArtKind[] = ["count", "compare", "add", "sub", "shapes"];
/** Same order as the lesson cards of the Teacher library: each lesson has its own cat. */
export const LESSON_CATS = ["catemy", "orange", "yellow", "blue", "pinkpatch", "black"] as const;

/** Where a topic / lesson sits in the curriculum; this alone decides its picture (as in the Teacher library). */
export type ArtSlot = { topic: number; lesson: number };
export const UNKNOWN_SLOT: ArtSlot = { topic: 0, lesson: 0 };
export const artKind = (slot: ArtSlot): ArtKind => ART_KINDS[slot.topic % ART_KINDS.length];
export const lessonCat = (slot: ArtSlot) => LESSON_CATS[(slot.topic + slot.lesson + 1) % LESSON_CATS.length];

const sameText = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * Pictures follow the position in the curriculum, exactly like the Teacher's library: the topic picture is chosen by the
 * topic's order among topics, the lesson cat by the lesson's order inside its topic.
 */
export function artSlots(skills: ParentSkillProgress[]) {
  const topics = [...new Set(skills.filter((skill) => skill.topicName).sort((a, b) => (a.topicOrder ?? 9999) - (b.topicOrder ?? 9999)).map((skill) => skill.topicName as string))];
  const lessonsOf = (topic: string) => skills.filter((skill) => sameText(skill.topicName, topic))
    .sort((a, b) => (a.lessonOrder ?? 9999) - (b.lessonOrder ?? 9999) || a.skillCode.localeCompare(b.skillCode));
  const topicIndex = (topic: string | null | undefined) => Math.max(0, topics.findIndex((name) => sameText(name, topic)));
  return {
    topics,
    topicSlot: (topic: string | null | undefined): ArtSlot => ({ topic: topicIndex(topic), lesson: 0 }),
    /** Slot of a skill's lesson. */
    skillSlot: (skill: ParentSkillProgress): ArtSlot => ({
      topic: topicIndex(skill.topicName), lesson: Math.max(0, lessonsOf(skill.topicName ?? "").findIndex((item) => item.skillCode === skill.skillCode)),
    }),
    /** Slot of work given for a lesson (found by the lesson's title; the topic alone when the lesson is unknown). */
    lessonSlot: (topic: string | null | undefined, lessonTitle: string | null | undefined): ArtSlot => {
      const lessons = lessonsOf(topic ?? "");
      const found = lessonTitle ? lessons.findIndex((item) => sameText(item.lessonTitle, lessonTitle)) : -1;
      return { topic: topicIndex(topic), lesson: Math.max(0, found) };
    },
  };
}
export type ArtSlots = ReturnType<typeof artSlots>;

/** The three kinds of work in "Bài được giao", in the order the teacher's Assignments page lists them. */
export type WorkKind = "ASSESSMENT" | "PRACTICE" | "REVIEW";
export const WORK_KINDS: WorkKind[] = ["ASSESSMENT", "PRACTICE", "REVIEW"];
export const WORK_LABEL: Record<WorkKind, string> = { ASSESSMENT: "Kiểm tra", PRACTICE: "Luyện tập", REVIEW: "Ôn tập" };
export const workKind = (item: { kind: string; review?: boolean }): WorkKind =>
  item.kind === "ASSESSMENT" ? "ASSESSMENT" : item.review ? "REVIEW" : "PRACTICE";

export type WorkTopic<T> = { name: string; raw: string; order: number; items: T[] };

/** Assigned work under the topic it belongs to, topics in curriculum order and work without a known topic last. */
export function groupWorkByTopic<T extends { topicName: string | null; topicOrder: number | null }>(items: T[]): WorkTopic<T>[] {
  const map = new Map<string, WorkTopic<T>>();
  for (const item of items) {
    const name = item.topicName ? parentTitle(item.topicName) : "Chủ đề khác";
    const group = map.get(name) ?? { name, raw: item.topicName ?? "", order: item.topicOrder ?? 9999, items: [] };
    group.items.push(item);
    map.set(name, group);
  }
  return [...map.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "vi"));
}
