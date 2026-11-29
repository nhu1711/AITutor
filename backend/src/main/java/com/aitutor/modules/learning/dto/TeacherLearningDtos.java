package com.aitutor.modules.learning.dto;

import java.util.List;

public final class TeacherLearningDtos {
  private TeacherLearningDtos() {}

  public record SkillSnapshot(
      String skillCode, String skillName, String masteryLevel, int practiceAttempts,
      int practiceCorrect, int practiceHintUses, int completedAssessments,
      Integer latestAssessmentCorrect, Integer latestAssessmentTotal,
      String latestAssessedAt, String evidenceStatus, String suggestedAction,
      String explanation) {}

  public record StudentLearning(long studentId, List<SkillSnapshot> skills) {}

  public record AttemptHistory(
      long attemptId, String exerciseCode, int exerciseVersion, String context,
      int attemptNumber, boolean correct, int hintCount, String startedAt,
      String submittedAt, Long elapsedMs) {}

  public record AssessmentHistory(
      long sessionId, int attemptNumber, int correctCount, int totalCount,
      String startedAt, String completedAt, Long elapsedMs,
      List<AttemptHistory> attempts) {}

  public record ErrorEvidenceSummary(String code, String name, int count, String lastObservedAt) {}

  public record SkillHistory(
      long studentId, String skillCode, List<AttemptHistory> practice,
      List<AssessmentHistory> assessments, List<ErrorEvidenceSummary> evidencedErrors) {}
}
