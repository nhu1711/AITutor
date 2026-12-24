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

/** One sentence about the child's results on this lesson. */
export function lessonLine(skill: ParentSkillProgress) {
  const parts: string[] = [];
  if (skill.practiceAttempts) parts.push(`Luyện đúng ${skill.practiceCorrect}/${skill.practiceAttempts} lượt`);
  if (skill.latestAssessmentTotal !== null) parts.push(`Kiểm tra gần nhất ${skill.latestAssessmentCorrect}/${skill.latestAssessmentTotal} câu`);
  return parts.join(" · ") || "Chưa làm bài nào trong khoảng này";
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

export type TopicGroup = { name: string; order: number; started: ParentSkillProgress[]; total: number };

/** Topics in curriculum order, each with the lessons the child has started (in lesson order). */
export function topicGroups(skills: ParentSkillProgress[]): TopicGroup[] {
  const map = new Map<string, TopicGroup>();
  for (const skill of skills) {
    const name = skill.topicName ? parentTitle(skill.topicName) : "Bài học khác";
    const group = map.get(name) ?? { name, order: skill.topicOrder ?? 9999, started: [], total: 0 };
    group.total += 1;
    if (skillTouched(skill)) group.started.push(skill);
    group.order = Math.min(group.order, skill.topicOrder ?? 9999);
    map.set(name, group);
  }
  const lessonOrder = (skill: ParentSkillProgress) => skill.lessonOrder ?? 9999;
  return [...map.values()]
    .map((group) => ({ ...group, started: group.started.sort((a, b) => lessonOrder(a) - lessonOrder(b) || a.skillCode.localeCompare(b.skillCode)) }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export type ArtKind = "count" | "compare" | "add" | "sub" | "shapes";
const KINDS: ArtKind[] = ["count", "compare", "add", "sub", "shapes"];

/** Picks the Student-style illustration from what the lesson is about; unknown titles get a stable pick. */
export function artKind(title: string): ArtKind {
  const text = title.toLowerCase();
  if (/cộng|gộp|thêm/.test(text)) return "add";
  if (/trừ|bớt|tách/.test(text)) return "sub";
  if (/so sánh|lớn hơn|bé hơn|thứ tự|sắp/.test(text)) return "compare";
  if (/hình|khối/.test(text)) return "shapes";
  if (/đếm|số|chục|đơn vị|nhóm/.test(text)) return "count";
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return KINDS[hash % KINDS.length];
}
