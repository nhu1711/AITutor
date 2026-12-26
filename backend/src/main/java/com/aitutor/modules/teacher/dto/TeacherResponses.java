package com.aitutor.modules.teacher.dto;

import java.time.Instant;
import java.util.List;
import com.fasterxml.jackson.databind.JsonNode;

public final class TeacherResponses {
  public record TeacherAccount(String fullName) {}
  private TeacherResponses() {}

  public record Grade(long id, String name) {}
  public record Classroom(long id, String name, String classCode, long gradeId,
      String schoolYear, int studentCount) {}

  public record Student(long id, String username, String fullName, Long gradeId) {}

  public record Content(
      long id,
      String kind,
      String code,
      String title,
      long gradeId,
      String subjectName,
      String topicName,
      String lessonCode,
      String lessonTitle,
      String skillCode,
      String skillName,
      String exerciseType,
      String activeSetCode,
      Integer activeSetVersion) {}
  public record CurriculumLesson(long id, String code, String title,
      String subjectName, String topicName) {}

  public record MaterialComponent(String componentType, int orderIndex, String text,
      String storageUrl, String altText, String transcript) {}
  public record MaterialPreview(long id, String code, String title, String materialType,
      String description, List<MaterialComponent> components) {}

  /** Published, read-only question content for the teacher library. Answer keys are never returned. */
  public record ContentPreview(long id, String kind, String title,
      List<ExerciseQuestionPreview> questions) {}
  public record ExerciseQuestionPreview(long id, String code, String title,
      int versionNumber, JsonNode question) {}

  public record Assignment(long id, long classroomId, String title, String description,
      String kind, String status, Instant assignedAt, Instant availableFrom, Instant dueAt,
      List<Long> contentIds, List<Long> studentIds, boolean review) {}

  public record StudentAssignment(long id, String title, String kind, String classroomName,
      Instant availableFrom, Instant dueAt, String status, Instant completedAt,
      List<String> publicContentIds, boolean review) {}
  public record AssignmentStudentStatus(long studentId, String fullName, String status,
      Instant completedAt, int attemptCount, int correctCount) {}
}
