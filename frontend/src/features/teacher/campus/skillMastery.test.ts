import { describe, expect, it } from "vitest";
import type { TeacherContent, TeacherCurrentError, TeacherLearningSnapshot } from "../../../types/teacher";
import { buildSkillRows, groupByTopic, levelOf, summarize } from "./skillMastery";

type LearningSkill = TeacherLearningSnapshot["skills"][number];
const skill = (skillCode: string, over: Partial<LearningSkill> = {}): LearningSkill => ({
  skillCode, skillName: `Kỹ năng ${skillCode}`, masteryLevel: "NOT_STARTED", practiceAttempts: 0, practiceCorrect: 0, practiceHintUses: 0, completedAssessments: 0,
  latestAssessmentCorrect: null, latestAssessmentTotal: null, latestAssessedAt: null, evidenceStatus: "NONE", suggestedAction: "NONE", explanation: "", practiceAiSupportUses: 0, ...over,
});
const assessed = (skillCode: string, masteryLevel: string, correct: number, over: Partial<LearningSkill> = {}) =>
  skill(skillCode, { masteryLevel, completedAssessments: 1, latestAssessmentCorrect: correct, latestAssessmentTotal: 5, latestAssessedAt: "2026-12-13T09:00:00Z", ...over });
const wrong = (skillCode: string, lessonId: number, exerciseId: number): TeacherCurrentError => ({
  studentId: 1, fullName: "An", lessonId, lessonCode: `L${lessonId}`, lessonTitle: `Bài ${lessonId}`, skillCode, skillName: skillCode, exerciseId, exerciseCode: `EX-${exerciseId}`,
  exerciseTitle: `Câu ${exerciseId}`, attemptId: exerciseId, context: "PRACTICE", attemptNumber: 1, observedAt: "2026-12-13T09:00:00Z",
});
const topic = (skillCode: string, topicName: string) => ({ skillCode, topicName } as TeacherContent);

describe("skill mastery", () => {
  it("takes the mastery level from the latest assessment only; practice alone never counts as mastery", () => {
    expect(levelOf(assessed("A", "MASTERED", 5))).toBe("mastered");
    expect(levelOf(assessed("A", "NEARLY_MASTERED", 3))).toBe("nearly");
    expect(levelOf(assessed("A", "DEVELOPING", 2))).toBe("developing");
    expect(levelOf(skill("A", { masteryLevel: "MASTERED", practiceAttempts: 9, practiceCorrect: 9 }))).toBe("unassessed");
    expect(levelOf(skill("A"))).toBe("new");
  });

  it("keeps mastery and current wrong questions as two separate facts of the same skill", () => {
    const rows = buildSkillRows(
      [assessed("NUM-01", "MASTERED", 5, { practiceAttempts: 4, practiceCorrect: 3 }), assessed("NUM-04", "DEVELOPING", 2)],
      [topic("NUM-01", "Chủ đề 1"), topic("NUM-04", "Chủ đề 1")],
      [wrong("NUM-01", 3, 1), wrong("NUM-04", 4, 2), wrong("NUM-04", 4, 3)],
    );
    expect(rows.map((row) => [row.skillCode, row.level, row.wrong.length])).toEqual([["NUM-01", "mastered", 1], ["NUM-04", "developing", 2]]);
    expect(rows[0].latest).toEqual({ correct: 5, total: 5, at: "2026-12-13T09:00:00Z" });
    expect(rows[0].topic).toBe("Chủ đề 1");

    const stats = summarize(rows);
    expect(stats).toMatchObject({ total: 2, assessed: 2, mastered: 1, needReview: 1, wrongQuestions: 3, wrongLessons: 2, skillsWithWrong: 2, practiceAttempts: 4, practiceCorrect: 3, practicePercent: 75 });
  });

  it("groups skills by topic in curriculum order and falls back when a skill has no topic", () => {
    const rows = buildSkillRows([skill("NUM-01"), skill("NUM-02"), skill("NUM-07"), skill("OPS-01")],
      [topic("NUM-01", "Các số từ 0 đến 10"), topic("NUM-02", "Các số từ 0 đến 10"), topic("NUM-07", "Các số từ 11 đến 20")], []);
    expect(groupByTopic(rows).map((group) => [group.topic, group.rows.length])).toEqual([["Các số từ 0 đến 10", 2], ["Các số từ 11 đến 20", 1], ["Chưa phân chủ đề", 1]]);
    expect(summarize(rows)).toMatchObject({ assessed: 0, mastered: 0, touched: 0, practicePercent: null });
  });
});
