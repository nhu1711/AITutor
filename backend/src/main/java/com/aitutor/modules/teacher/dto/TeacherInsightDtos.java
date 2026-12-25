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

  /**
   * A question the student currently has wrong: the latest valid attempt on that question (practice
   * or completed assessment) was wrong. A later correct answer clears it, so a student only ever has
   * one current mistake per question. {@code attemptId}/{@code observedAt} identify that latest attempt.
   */
  public record CurrentError(
      long studentId, String fullName, long lessonId, String lessonCode, String lessonTitle,
      String skillCode, String skillName, long exerciseId, String exerciseCode, String exerciseTitle,
      long attemptId, String context, int attemptNumber, String observedAt) {}

  /** A submitted question, preserved at the version the child actually saw. */
  public record AttemptReview(long attemptId, long studentId, String exerciseTitle,
      String context, int attemptNumber, boolean correct, String submittedAt,
      JsonNode question, JsonNode answer, JsonNode correctAnswer, List<ShownHint> hints) {}

  public record ShownHint(String source, JsonNode content, String requestedAt) {}

  public record ExerciseChoice(long id, String title) {}

  /**
   * One suggested review = one question the student currently has wrong ({@code exerciseId}, answered wrongly
   * in {@code attemptId}). It stays PENDING until the teacher decides (BR-10); it disappears as soon as the
   * student answers that question correctly. {@code id} is only set once the teacher has decided; a PENDING
   * suggestion is derived from the current errors, so it has no row yet.
   */
  public record Recommendation(
      Long id, long studentId, String studentName, String skillCode, String skillName,
      long lessonId, String lessonTitle, String context, long exerciseId, String exerciseTitle,
      long attemptId, String observedAt, String masteryLevel, long suggestedExerciseId, String suggestedExerciseTitle,
      List<ExerciseChoice> exerciseChoices, String status, Long assignedExerciseId, String assignedExerciseTitle,
      Long assignmentId) {}

  /** Identifies the wrong question being decided on; {@code assignExerciseId} swaps the review exercise. */
  public record SuggestionRef(
      @Positive long studentId, @Positive long exerciseId, @Positive long attemptId,
      @Positive Long assignExerciseId) {}

  /**
   * UC-18: one decision for several suggestions of the same classroom. ACCEPTED/MODIFIED create one Practice
   * assignment per student (students getting the same exercises share one); REJECTED creates none (BR-10).
   * {@code exerciseId} (MODIFIED) makes everybody redo one shared exercise instead.
   */
  public record BatchRecommendationReview(
      @jakarta.validation.constraints.NotEmpty @Size(max = 120)
          List<@jakarta.validation.constraints.NotNull @jakarta.validation.Valid SuggestionRef> items,
      @NotBlank @Pattern(regexp = "ACCEPTED|MODIFIED|REJECTED") String decision,
      @Positive Long exerciseId, @Size(max = 150) String title,
      java.time.Instant availableFrom, java.time.Instant dueAt) {}

  public record BatchRecommendationReviewResult(String status, int reviewed, List<Long> assignmentIds) {}
}
