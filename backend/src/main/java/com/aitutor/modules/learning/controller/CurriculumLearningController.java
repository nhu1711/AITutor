package com.aitutor.modules.learning.controller;

import com.aitutor.modules.learning.service.CurriculumLearningService;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.context.annotation.Profile;

@RestController
@Profile("database")
@RequestMapping("/api/v1/curriculum")
public class CurriculumLearningController {
  private final CurriculumLearningService service;

  public CurriculumLearningController(CurriculumLearningService service) {
    this.service = service;
  }

  @GetMapping("/grades")
  public List<Map<String, Object>> grades(HttpSession session) {
    service.student(session);
    return service.grades();
  }

  @GetMapping("/grades/{gradeId}/subjects")
  public List<Map<String, Object>> subjects(@PathVariable String gradeId, HttpSession session) {
    service.student(session);
    return service.subjects(gradeId);
  }

  @GetMapping("/subjects/{subjectId}/topics")
  public List<Map<String, Object>> topics(@PathVariable String subjectId, HttpSession session) {
    service.student(session);
    return service.topics(subjectId);
  }

  @GetMapping("/subjects/{subjectId}/outline")
  public List<Map<String, Object>> outline(@PathVariable String subjectId, HttpSession session) {
    service.student(session);
    return service.outline(subjectId);
  }

  @GetMapping("/subjects/{subjectId}/practice-catalog")
  public List<Map<String, Object>> practiceCatalog(
      @PathVariable String subjectId, HttpSession session) {
    long studentId = service.student(session);
    return service.practiceCatalog(studentId, subjectId);
  }

  @GetMapping("/topics/{topicId}/lessons")
  public List<Map<String, Object>> lessons(@PathVariable String topicId, HttpSession session) {
    service.student(session);
    return service.lessons(topicId);
  }

  @GetMapping("/lessons/{lessonId}")
  public Map<String, Object> lesson(@PathVariable String lessonId, HttpSession session) {
    service.student(session);
    return service.lesson(lessonId);
  }
}
