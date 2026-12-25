import type { TeacherContent, TeacherCurrentError, TeacherLearningSnapshot } from "../../../types/teacher";

/**
 * Two separate signals per skill, never mixed:
 *  - mastery = the result of the most recent assessment of the skill ("latest wins"); practice never changes it;
 *  - wrong questions = questions whose latest attempt (practice or assessment) is wrong right now.
 */

type LearningSkill = TeacherLearningSnapshot["skills"][number];

export type SkillLevel = "mastered" | "nearly" | "developing" | "unassessed" | "new";

export const LEVEL_LABEL: Record<SkillLevel, string> = {
  mastered: "Đã thành thạo", nearly: "Gần thành thạo", developing: "Đang phát triển", unassessed: "Chưa kiểm tra", new: "Chưa học",
};

export type SkillRow = {
  skillCode: string;
  name: string;
  topic: string;
  level: SkillLevel;
  practiceAttempts: number;
  practiceCorrect: number;
  latest: { correct: number; total: number; at: string | null } | null;
  wrong: TeacherCurrentError[];
};

const ASSESSED: SkillLevel[] = ["mastered", "nearly", "developing"];
export const isAssessed = (level: SkillLevel) => ASSESSED.includes(level);

export function levelOf(skill: Pick<LearningSkill, "completedAssessments" | "masteryLevel" | "practiceAttempts">): SkillLevel {
  if (skill.completedAssessments === 0) return skill.practiceAttempts > 0 ? "unassessed" : "new";
  if (skill.masteryLevel === "MASTERED") return "mastered";
  if (skill.masteryLevel === "NEARLY_MASTERED") return "nearly";
  if (skill.masteryLevel === "DEVELOPING") return "developing";
  return "unassessed";
}

export function buildSkillRows(skills: LearningSkill[], content: TeacherContent[], studentErrors: TeacherCurrentError[]): SkillRow[] {
  const topicBySkill = new Map<string, string>();
  for (const item of content) if (item.skillCode && item.topicName && !topicBySkill.has(item.skillCode)) topicBySkill.set(item.skillCode, item.topicName);
  const wrongBySkill = new Map<string, TeacherCurrentError[]>();
  for (const item of studentErrors) wrongBySkill.set(item.skillCode, [...(wrongBySkill.get(item.skillCode) ?? []), item]);
  return skills.map((skill) => ({
    skillCode: skill.skillCode,
    name: skill.skillName,
    topic: topicBySkill.get(skill.skillCode) ?? "Chưa phân chủ đề",
    level: levelOf(skill),
    practiceAttempts: skill.practiceAttempts,
    practiceCorrect: skill.practiceCorrect,
    latest: skill.completedAssessments > 0 && skill.latestAssessmentCorrect !== null && skill.latestAssessmentTotal !== null
      ? { correct: skill.latestAssessmentCorrect, total: skill.latestAssessmentTotal, at: skill.latestAssessedAt } : null,
    wrong: wrongBySkill.get(skill.skillCode) ?? [],
  }));
}

export function summarize(rows: SkillRow[]) {
  const assessed = rows.filter((row) => isAssessed(row.level));
  const practiceAttempts = rows.reduce((sum, row) => sum + row.practiceAttempts, 0);
  const practiceCorrect = rows.reduce((sum, row) => sum + row.practiceCorrect, 0);
  const wrong = rows.flatMap((row) => row.wrong);
  return {
    total: rows.length,
    assessed: assessed.length,
    mastered: assessed.filter((row) => row.level === "mastered").length,
    needReview: assessed.filter((row) => row.level !== "mastered").length,
    touched: rows.filter((row) => row.level !== "new").length,
    wrongQuestions: wrong.length,
    wrongLessons: new Set(wrong.map((item) => item.lessonId)).size,
    skillsWithWrong: rows.filter((row) => row.wrong.length > 0).length,
    practiceAttempts,
    practiceCorrect,
    practicePercent: practiceAttempts ? Math.round((practiceCorrect / practiceAttempts) * 100) : null,
  };
}

/** Topics in the order their first skill appears (skills come in curriculum order). */
export function groupByTopic(rows: SkillRow[]) {
  const topics = new Map<string, SkillRow[]>();
  for (const row of rows) topics.set(row.topic, [...(topics.get(row.topic) ?? []), row]);
  return [...topics].map(([topic, items]) => ({ topic, rows: items }));
}
