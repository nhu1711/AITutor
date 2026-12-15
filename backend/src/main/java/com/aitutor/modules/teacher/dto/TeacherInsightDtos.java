package com.aitutor.modules.teacher.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class TeacherInsightDtos {
  private TeacherInsightDtos() {}

  public record StudentProgress(
      long studentId, String username, String fullName, int masteredSkills,
      int developingSkills, int assessedSkills, int assignedWork, int completedWork,
      Integer assessmentAccuracyPercent) {}

  public record ClassProgress(long classroomId, List<StudentProgress> students) {}

  public record EvidenceGroup(
      String skillCode, String errorCode, String errorName, int occurrences,
      int affectedStudents, List<EvidenceStudent> students) {}

  public record EvidenceStudent(long studentId, String fullName, int occurrences,
      int attemptCount, String lastObservedAt) {}

  public record EvidenceOccurrence(
      long evidenceId, long attemptId, String skillCode, String errorCode, String errorName,
      String description, java.math.BigDecimal confidence, String observedAt,
      String exerciseCode, String exerciseTitle, int exerciseVersion, String context,
      int attemptNumber, String startedAt, String submittedAt) {}

  public record DifficultyGroup(
      long lessonId, String lessonCode, String lessonTitle, String errorCode, String errorName,
      String patternStatus, List<String> skillCodes, int occurrences, List<DifficultyStudent> students) {}

  public record DifficultyStudent(
      long studentId, String fullName, int attemptCount, int occurrences, String lastObservedAt) {}

  public record ExerciseChoice(long id, String title) {}

  public record Recommendation(
      long id, long studentId, String studentName, String skillCode, String skillName,
      String type, String reason, int evidenceAttemptCount, String masteryLevel,
      String evidenceObservedAt, long suggestedExerciseId, String suggestedExerciseTitle,
      List<ExerciseChoice> exerciseChoices, String status, Long assignmentId) {}

  public record RecommendationReview(
      @NotBlank @Pattern(regexp = "ACCEPTED|MODIFIED|REJECTED") String decision,
      @Positive Long exerciseId, @Size(max = 150) String title) {}

  public record RecommendationReviewResult(
      long recommendationId, String status, Long assignmentId) {}
}
