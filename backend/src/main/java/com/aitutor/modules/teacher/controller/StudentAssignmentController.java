package com.aitutor.modules.teacher.controller;

import com.aitutor.modules.teacher.dto.TeacherResponses.StudentAssignment;
import com.aitutor.modules.teacher.service.TeacherCoreService;
import com.aitutor.modules.teacher.service.AssignmentLearningService;
import java.util.Map;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/learning/assignments")
public class StudentAssignmentController {
  private final TeacherCoreService service;
  private final AssignmentLearningService learning;

  public StudentAssignmentController(TeacherCoreService service, AssignmentLearningService learning) {
    this.service = service;
    this.learning = learning;
  }

  @GetMapping
  public List<StudentAssignment> mine(HttpSession session) {
    return service.studentAssignments(session);
  }

  @GetMapping("/{assignmentId}")
  public StudentAssignment detail(@PathVariable long assignmentId, HttpSession session) {
    return learning.detail(session, assignmentId);
  }

  @GetMapping("/{assignmentId}/exercises")
  public List<Map<String, Object>> practiceExercises(@PathVariable long assignmentId,
      HttpSession session) {
    return learning.practiceExercises(session, assignmentId);
  }

  @PostMapping("/{assignmentId}/practice/exercises/{exerciseId}/runs")
  public Map<String, Object> openPractice(@PathVariable long assignmentId,
      @PathVariable String exerciseId, HttpSession session) {
    return learning.openPractice(session, assignmentId, exerciseId);
  }

  @PostMapping("/{assignmentId}/assessment/sessions")
  public Map<String, Object> startAssessment(@PathVariable long assignmentId, HttpSession session) {
    return learning.startAssessment(session, assignmentId);
  }
}
