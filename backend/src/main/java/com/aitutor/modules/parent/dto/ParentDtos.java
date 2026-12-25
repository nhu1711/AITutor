package com.aitutor.modules.parent.dto;

import java.util.List;

public final class ParentDtos {
  private ParentDtos() {}

  public record LinkCode(String code, String expiresAt) {}
  public record Child(long studentId, String fullName, String gradeName, String linkedAt) {}
  public record SkillProgress(String skillCode, String skillName, String masteryLevel,
      double masteryScore, int practiceAttempts, int practiceCorrect, int hintUses,
      int completedAssessments, Integer latestAssessmentCorrect, Integer latestAssessmentTotal,
      String latestAssessmentAt, int aiSupportUses,
      String topicName, Integer topicOrder, String lessonTitle, Integer lessonOrder) {}
  public record Activity(String kind, long activityId, String title, String skillCodes,
      Boolean correct, Integer correctCount, Integer totalCount, int hintCount,
      String occurredAt, Long elapsedMs, int aiSupportCount) {}
  /**
   * {@code review} marks practice the teacher made from the Support suggestions ("Ôn tập"). The topic and lesson are the
   * ones the child sees in the Student area, taken from the first exercise of the assignment (null when it has none).
   */
  public record Assignment(long assignmentId, String title, String kind, String status,
      String assignedAt, String availableFrom, String dueAt, int contentCount,
      boolean review, String topicName, Integer topicOrder, String lessonTitle) {}
  public record AssignmentDetail(long assignmentId, String title, String kind, String status,
      String assignedAt, String availableFrom, String dueAt, String completedAt,
      List<String> contentTitles, int practiceAttempts, int practiceCorrect,
      Integer assessmentCorrect, Integer assessmentTotal, boolean review, String topicName, String lessonTitle) {}
  public record Progress(long studentId, String fullName, String gradeName, String from,
      String to, List<SkillProgress> skills, List<Activity> activities,
      List<Assignment> assignments) {}
  public record Report(long studentId, String from, String to, int practiceAttempts,
      int practiceCorrect, Integer practiceAccuracyPercent, int hintUses,
      int completedAssessments, int assessmentCorrect, int assessmentQuestions,
      Integer assessmentAccuracyPercent, int assignedWork, int completedWork,
      long studyTimeMs, List<SkillProgress> skills, int aiSupportUses) {}

  /** Mastery recorded when one Assessment completed (assessment_result_snapshots). */
  public record MasteryPoint(long sessionId, String completedAt, String masteryLevel,
      int correctCount, int questionCount, double normalizedScore) {}

  /**
   * UC-22 (7a): read-only history of one skill for a period. {@code currentMasteryLevel} is the
   * level at read time; {@code masteryHistory} only contains levels actually recorded by completed
   * Assessments in the period and is never reconstructed from the current level.
   */
  public record SkillHistory(long studentId, String skillCode, String skillName,
      String currentMasteryLevel, double currentMasteryScore, String from, String to,
      List<Activity> practice, List<Activity> assessments, List<MasteryPoint> masteryHistory) {}
}
