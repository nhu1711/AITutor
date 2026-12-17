package com.aitutor.modules.learning.controller;

import com.aitutor.modules.learning.dto.TeacherLearningDtos.SkillHistory;
import com.aitutor.modules.learning.dto.TeacherLearningDtos.StudentLearning;
import com.aitutor.modules.learning.service.TeacherLearningService;
import jakarta.servlet.http.HttpSession;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/teacher/students")
public class TeacherLearningController {
  private final TeacherLearningService service;

  public TeacherLearningController(TeacherLearningService service) {
    this.service = service;
  }

  @GetMapping("/{studentId}/learning")
  public StudentLearning summary(@PathVariable long studentId,
      @RequestParam(required = false) java.time.Instant from,
      @RequestParam(required = false) java.time.Instant to, HttpSession session) {
    return service.summary(session, studentId, from, to);
  }

  @GetMapping("/{studentId}/skills/{skillCode}/history")
  public SkillHistory history(@PathVariable long studentId, @PathVariable String skillCode,
      @RequestParam(required = false) java.time.Instant from,
      @RequestParam(required = false) java.time.Instant to, HttpSession session) {
    return service.history(session, studentId, skillCode, from, to);
  }
}
