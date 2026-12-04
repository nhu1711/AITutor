package com.aitutor.modules.admin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class AdminExerciseDtos {
  private AdminExerciseDtos() {}

  public record ExerciseHintItem(
      long id, int level, String hintType, String text, String source, String status) {}

  public record ExerciseVersionItem(
      long id,
      int versionNumber,
      Map<String, Object> questionData,
      Map<String, Object> answerKey,
      Map<String, Object> gradingRule,
      Instant createdAt,
      boolean published,
      boolean currentPublication,
      Instant publishedAt,
      long attemptCount,
      long assessmentSetCount,
      List<ExerciseHintItem> hints) {}

  public record ExerciseSkillLink(
      long skillId, String skillCode, String skillName, BigDecimal weight) {}

  public record ExerciseLessonLink(
      long lessonId, String lessonCode, String lessonTitle, String topicName, int orderIndex) {}

  public record AdminExerciseItem(
      long id,
      String code,
      String title,
      String exerciseType,
      String interactionType,
      String difficulty,
      String status,
      String origin,
      String instructionAudioText,
      Instant createdAt,
      boolean lockedForInPlaceEdit,
      String lockReason,
      int latestVersionNumber,
      boolean hasPublishedVersion,
      long totalAttempts,
      List<ExerciseSkillLink> skills,
      List<ExerciseLessonLink> lessons,
      List<ExerciseVersionItem> versions) {}

  public record ExerciseSkillOption(long id, String code, String name) {}

  public record ExerciseLessonOption(long id, String code, String title, String topicName) {}

  public record ExerciseReferences(
      List<ExerciseSkillOption> skills,
      List<ExerciseLessonOption> lessons,
      List<String> authorableTypes,
      boolean publisherWorkflowAvailable,
      String publisherBlockedReason) {}

  public record HintInput(
      @Min(1) @Max(5) int level,
      String hintType,
      @NotBlank @Size(max = 1000) String text) {}

  public record CreateExerciseRequest(
      @NotBlank @Size(max = 50) String code,
      @NotBlank @Size(max = 200) String title,
      @NotBlank String interactionType,
      @NotBlank String difficulty,
      @Size(max = 1000) String instructionAudioText,
      @NotNull Map<String, Object> questionData,
      @NotNull Map<String, Object> answerKey,
      @Valid List<HintInput> hints,
      List<Long> skillIds,
      List<Long> lessonIds) {}

  public record UpdateDraftExerciseRequest(
      @NotBlank @Size(max = 200) String title,
      @NotBlank String difficulty,
      @Size(max = 1000) String instructionAudioText,
      Map<String, Object> questionData,
      Map<String, Object> answerKey,
      @Valid List<HintInput> hints,
      List<Long> skillIds,
      List<Long> lessonIds) {}

  public record CreateDraftVersionRequest(
      @NotNull Map<String, Object> questionData,
      @NotNull Map<String, Object> answerKey,
      @Valid List<HintInput> hints) {}

  public record CloneExerciseRequest(
      @NotBlank @Size(max = 50) String newCode, @Size(max = 200) String newTitle) {}

  public record ValidationResult(boolean valid, List<String> errors) {}
}
