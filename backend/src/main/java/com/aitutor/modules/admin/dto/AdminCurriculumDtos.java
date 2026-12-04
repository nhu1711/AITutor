package com.aitutor.modules.admin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class AdminCurriculumDtos {
  private AdminCurriculumDtos() {}

  public record GradeItem(long id, int gradeNumber, String name) {}

  public record SubjectItem(
      long id, String code, String name, String description, String status, List<Long> gradeIds) {}

  public record TopicItem(
      long id,
      long gradeId,
      String gradeName,
      long subjectId,
      String subjectCode,
      String subjectName,
      String code,
      String name,
      String description,
      int orderIndex,
      String status) {}

  public record OutcomeItem(
      long id,
      long gradeId,
      long subjectId,
      String code,
      String description,
      String sourceDocument,
      String sourcePage) {}

  public record SkillItem(
      long id,
      long gradeId,
      long subjectId,
      String code,
      String name,
      String description,
      String observableIndicator,
      String evidenceExample,
      String reviewStatus,
      List<Long> outcomeIds,
      List<Long> prerequisiteSkillIds) {}

  public record LessonSkillLink(long skillId, String skillCode, String skillName, String role) {}

  public record LessonItem(
      long id,
      long topicId,
      String topicCode,
      String topicName,
      String code,
      String title,
      String description,
      int orderIndex,
      String status,
      int version,
      List<LessonSkillLink> skills) {}

  public record CurriculumOverview(
      List<GradeItem> grades,
      List<SubjectItem> subjects,
      List<TopicItem> topics,
      List<OutcomeItem> outcomes,
      List<SkillItem> skills,
      List<LessonItem> lessons) {}

  public record CreateSubjectRequest(
      @NotBlank @Size(max = 30) String code,
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      List<Long> gradeIds) {}

  public record UpdateSubjectRequest(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      @NotBlank String status,
      List<Long> gradeIds) {}

  public record CreateTopicRequest(
      @NotNull Long gradeId,
      @NotNull Long subjectId,
      @NotBlank @Size(max = 40) String code,
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      @Min(0) Integer orderIndex,
      String status) {}

  public record UpdateTopicRequest(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      @NotNull @Min(0) Integer orderIndex,
      @NotBlank String status) {}

  public record CreateOutcomeRequest(
      @NotNull Long gradeId,
      @NotNull Long subjectId,
      @NotBlank @Size(max = 30) String code,
      @NotBlank @Size(max = 1000) String description,
      @Size(max = 100) String sourceDocument,
      @Size(max = 25) String sourcePage) {}

  public record UpdateOutcomeRequest(
      @NotBlank @Size(max = 1000) String description,
      @Size(max = 100) String sourceDocument,
      @Size(max = 25) String sourcePage) {}

  public record CreateSkillRequest(
      @NotNull Long gradeId,
      @NotNull Long subjectId,
      @NotBlank @Size(max = 40) String code,
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      @Size(max = 1000) String observableIndicator,
      @Size(max = 1000) String evidenceExample,
      String reviewStatus,
      List<Long> outcomeIds,
      List<Long> prerequisiteSkillIds) {}

  public record UpdateSkillRequest(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 1000) String description,
      @Size(max = 1000) String observableIndicator,
      @Size(max = 1000) String evidenceExample,
      @NotBlank String reviewStatus,
      List<Long> outcomeIds,
      List<Long> prerequisiteSkillIds) {}

  public record LessonSkillInput(@NotNull Long skillId, String role) {}

  public record CreateLessonRequest(
      @NotNull Long topicId,
      @NotBlank @Size(max = 40) String code,
      @NotBlank @Size(max = 200) String title,
      @Size(max = 1000) String description,
      @Min(0) Integer orderIndex,
      String status,
      @Valid List<LessonSkillInput> skills) {}

  public record UpdateLessonRequest(
      @NotNull Long topicId,
      @NotBlank @Size(max = 200) String title,
      @Size(max = 1000) String description,
      @NotNull @Min(0) Integer orderIndex,
      @NotBlank String status,
      @Valid List<LessonSkillInput> skills) {}
}
