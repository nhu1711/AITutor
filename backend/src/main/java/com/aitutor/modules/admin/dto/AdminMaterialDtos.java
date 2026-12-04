package com.aitutor.modules.admin.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class AdminMaterialDtos {
  private AdminMaterialDtos() {}

  public record MaterialComponentItem(
      long id,
      String componentType,
      int orderIndex,
      String text,
      Long mediaResourceId,
      String storageUrl,
      String mimeType,
      String altText,
      String transcript,
      BigDecimal durationSeconds,
      String rightsNote) {}

  public record MaterialLessonRef(
      long id, String code, String title, String topicName, Integer orderIndex) {}

  public record MaterialSkillRef(long id, String code, String name) {}

  public record AdminMaterialItem(
      long id,
      String code,
      String title,
      String materialType,
      String description,
      String origin,
      String status,
      int version,
      Instant createdAt,
      long referencedCount,
      List<MaterialComponentItem> components,
      List<MaterialLessonRef> lessons,
      List<MaterialSkillRef> skills) {}

  public record MaterialReferences(
      List<MaterialLessonRef> lessons, List<MaterialSkillRef> skills) {}

  public record LessonOrderInput(@NotNull Long lessonId, @Min(0) Integer orderIndex) {}

  public record ComponentInput(
      @NotBlank String componentType,
      @Size(max = 4000) String text,
      @Size(max = 1000) String storageUrl,
      @Size(max = 120) String mimeType,
      @Size(max = 500) String altText,
      @Size(max = 4000) String transcript,
      BigDecimal durationSeconds,
      @Size(max = 500) String rightsNote) {}

  public record CreateMaterialRequest(
      @NotBlank @Size(max = 50) String code,
      @NotBlank @Size(max = 200) String title,
      @NotBlank String materialType,
      @Size(max = 1000) String description,
      String status,
      @Valid List<ComponentInput> components,
      List<Long> lessonIds,
      @Valid List<LessonOrderInput> lessonOrders,
      List<Long> skillIds) {}

  public record UpdateMaterialRequest(
      @NotBlank @Size(max = 200) String title,
      @NotBlank String materialType,
      @Size(max = 1000) String description,
      @NotBlank String status,
      @Valid List<ComponentInput> components,
      List<Long> lessonIds,
      @Valid List<LessonOrderInput> lessonOrders,
      List<Long> skillIds) {}

  public record UpdateMaterialStatusRequest(@NotBlank String status) {}
}
