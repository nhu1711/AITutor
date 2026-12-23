package com.aitutor.modules.teacher.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import com.fasterxml.jackson.databind.JsonNode;

public final class TeacherInsightDtos {
  private TeacherInsightDtos() {}

  public record StudentProgress(
      long studentId, String username, String fullName, int masteredSkills,
      int developingSkills, int assessedSkills, int assignedWork, int completedWork,
      Integer assessmentAccuracyPercent, int practiceAttempts, int practiceCorrect,
      Integer practiceAccuracyPercent, int practiceHintUses, int practiceAiSupportUses) {}

  public record ClassProgress(long classroomId, List<StudentProgress> students) {}

  /** How many students of the class are at each current Mastery level for one skill. */
  public record SkillMastery(String skillCode, String skillName, int totalStudents, int mastered,
      int nearlyMastered, int developing, int notStarted) {}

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

  /** A submitted question, preserved at the version the child actually saw. */
  public record AttemptReview(long attemptId, long studentId, String exerciseTitle,
      String context, int attemptNumber, boolean correct, String submittedAt,
      JsonNode question, JsonNode answer, JsonNode correctAnswer, List<ShownHint> hints) {}

  public record ShownHint(String source, JsonNode content, String requestedAt) {}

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
      @Positive Long exerciseId, @Size(max = 150) String title,
      java.time.Instant availableFrom, java.time.Instant dueAt) {
    public RecommendationReview(String decision, Long exerciseId, String title) {
      this(decision, exerciseId, title, null, null);
    }
  }

  /**
   * UC-18 (step 4, group recipients): one decision applied to several PENDING recommendations of
   * the same classroom and Skill. ACCEPTED/MODIFIED create one Practice assignment for all their
   * students; REJECTED creates none (BR-10).
   */
  public record BatchRecommendationReview(
      @jakarta.validation.constraints.NotEmpty @Size(max = 60)
          List<@jakarta.validation.constraints.NotNull @Positive Long> recommendationIds,
      @NotBlank @Pattern(regexp = "ACCEPTED|MODIFIED|REJECTED") String decision,
      @Positive Long exerciseId, @Size(max = 150) String title,
      java.time.Instant availableFrom, java.time.Instant dueAt) {}

  public record BatchRecommendationReviewResult(
      List<Long> recommendationIds, String status, Long assignmentId) {}

  public record RecommendationReviewResult(
      long recommendationId, String status, Long assignmentId) {}
}
