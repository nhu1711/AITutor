package com.aitutor.modules.learning.controller;

import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.context.annotation.Profile;

@RestController
@Profile("database")
@RequestMapping("/api/v1/learning")
public class StudentLearningController {
  private final StudentLearningService service;
  private final CurriculumLearningService curriculum;

  public StudentLearningController(StudentLearningService service, CurriculumLearningService curriculum) {
    this.service = service;
    this.curriculum = curriculum;
  }

  @GetMapping("/lessons/{lessonId}/material")
  public Map<String, Object> material(@PathVariable String lessonId, HttpSession session) {
    service.student(session);
    return curriculum.material(lessonId);
  }

  @GetMapping("/lessons/{lessonId}/exercises")
  public List<Map<String, Object>> exercises(@PathVariable String lessonId, HttpSession session) {
    service.student(session);
    return curriculum.practiceExercises(lessonId);
  }

  @GetMapping("/lessons/{lessonId}/assessment")
  public Map<String, Object> assessment(@PathVariable String lessonId, HttpSession session) {
    service.student(session);
    return curriculum.assessment(lessonId);
  }

  @PostMapping("/practice/exercises/{exerciseId}/runs")
  public Map<String, Object> open(@PathVariable String exerciseId, @RequestParam String lessonId, HttpSession session) {
    return service.openPractice(service.student(session), exerciseId, lessonId, false);
  }

  @PostMapping("/practice/exercises/{exerciseId}/runs/restart")
  public Map<String, Object> restart(@PathVariable String exerciseId, @RequestParam String lessonId, HttpSession session) {
    return service.openPractice(service.student(session), exerciseId, lessonId, true).get("run") instanceof Map<?, ?> run
        ? (Map<String, Object>) run : Map.of();
  }

  @PostMapping("/practice/runs/{runId}/submit")
  public Map<String, Object> submitPractice(@PathVariable String runId, @RequestBody JsonNode answer, HttpSession session) {
    return service.submitPractice(service.student(session), runId, answer);
  }

  @GetMapping("/practice/exercises/{exerciseId}/progress")
  public Map<String, Object> progress(@PathVariable String exerciseId, HttpSession session) {
    return service.progress(service.student(session), exerciseId);
  }

  @GetMapping("/lessons/{lessonId}/practice-summary")
  public Map<String, Object> summary(@PathVariable String lessonId, HttpSession session) {
    return service.practiceSummary(service.student(session), lessonId);
  }

  @GetMapping("/lessons/{lessonId}/completed-practice")
  public Map<String, Object> completedPractice(@PathVariable String lessonId, HttpSession session) {
    return service.completedPractice(service.student(session), lessonId);
  }

  @GetMapping("/lessons/{lessonId}/latest-assessment-result")
  public Map<String, Object> latestResult(@PathVariable String lessonId, HttpSession session) {
    return service.latestAssessmentResult(service.student(session), lessonId);
  }

  @GetMapping("/practice/runs/{runId}/hints")
  public List<Map<String, Object>> hints(@PathVariable String runId, HttpSession session) {
    return service.hints(service.student(session), runId);
  }

  @PostMapping("/practice/runs/{runId}/hints/next")
  public Map<String, Object> nextHint(@PathVariable String runId, HttpSession session) {
    return service.nextHint(service.student(session), runId);
  }

  @PostMapping("/assessments/{assessmentId}/sessions")
  public Map<String, Object> start(@PathVariable String assessmentId, HttpSession session) {
    return service.startSession(service.student(session), assessmentId);
  }

  @PostMapping("/assessment-sessions/{sessionId}/exercises/{exerciseId}/attempts")
  public Map<String, Object> attempt(@PathVariable String sessionId, @PathVariable String exerciseId, HttpSession session) {
    return service.startAssessmentAttempt(service.student(session), sessionId, exerciseId);
  }

  @PostMapping("/assessment-attempts/{attemptId}/submit")
  public Map<String, Object> draft(@PathVariable String attemptId, @RequestBody JsonNode answer, HttpSession session) {
    return service.saveDraft(service.student(session), attemptId, answer);
  }

  @PostMapping("/assessment-sessions/{sessionId}/complete")
  public Map<String, Object> complete(@PathVariable String sessionId, HttpSession session) {
    return service.complete(service.student(session), sessionId);
  }

  @GetMapping("/skills/{skillId}/mastery")
  public Map<String, Object> mastery(@PathVariable String skillId, HttpSession session) {
    return service.mastery(service.student(session), skillId);
  }
}
