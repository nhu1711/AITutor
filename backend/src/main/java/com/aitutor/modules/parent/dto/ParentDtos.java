package com.aitutor.modules.parent.dto;

import java.util.List;

public final class ParentDtos {
  private ParentDtos() {}

  public record LinkCode(String code, String expiresAt) {}
  public record Child(long studentId, String fullName, String gradeName, String linkedAt) {}
  public record SkillProgress(String skillCode, String skillName, String masteryLevel,
      double masteryScore, int practiceAttempts, int practiceCorrect, int hintUses,
      int completedAssessments, Integer latestAssessmentCorrect, Integer latestAssessmentTotal,
      String latestAssessmentAt) {}
  public record Activity(String kind, long activityId, String title, String skillCodes,
      Boolean correct, Integer correctCount, Integer totalCount, int hintCount,
      String occurredAt, Long elapsedMs) {}
  public record Assignment(long assignmentId, String title, String kind, String status,
      String assignedAt, String availableFrom, String dueAt, int contentCount) {}
  public record AssignmentDetail(long assignmentId, String title, String kind, String status,
      String assignedAt, String availableFrom, String dueAt, String completedAt,
      List<String> contentTitles, int practiceAttempts, int practiceCorrect,
      Integer assessmentCorrect, Integer assessmentTotal) {}
  public record Progress(long studentId, String fullName, String gradeName, String from,
      String to, List<SkillProgress> skills, List<Activity> activities,
      List<Assignment> assignments) {}
  public record Report(long studentId, String from, String to, int practiceAttempts,
      int practiceCorrect, Integer practiceAccuracyPercent, int hintUses,
      int completedAssessments, int assessmentCorrect, int assessmentQuestions,
      Integer assessmentAccuracyPercent, int assignedWork, int completedWork,
      long studyTimeMs, List<SkillProgress> skills) {}
}
