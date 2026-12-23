package com.aitutor.modules.teacher.controller;

import com.aitutor.modules.teacher.dto.TeacherInsightDtos.BatchRecommendationReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.BatchRecommendationReviewResult;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.ClassProgress;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.AttemptReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.EvidenceGroup;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.EvidenceOccurrence;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.DifficultyGroup;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.Recommendation;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.SkillMastery;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.RecommendationReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.RecommendationReviewResult;
import com.aitutor.modules.teacher.service.TeacherInsightsService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/teacher")
public class TeacherInsightsController {
  private final TeacherInsightsService service;

  public TeacherInsightsController(TeacherInsightsService service) { this.service = service; }

  @GetMapping("/classes/{classroomId}/progress")
  public ClassProgress progress(@PathVariable long classroomId,
      @RequestParam(required = false) String skillCode,
      @RequestParam(required = false) String activity,
      @RequestParam(required = false) Instant from,
      @RequestParam(required = false) Instant to,
      HttpSession session) {
    return service.classProgress(session, classroomId, skillCode, activity, from, to);
  }

  @GetMapping("/classes/{classroomId}/skill-mastery")
  public List<SkillMastery> skillMastery(@PathVariable long classroomId, HttpSession session) {
    return service.skillMastery(session, classroomId);
  }

  @GetMapping("/classes/{classroomId}/students/{studentId}/attempts/{attemptId}/review")
  public AttemptReview attemptReview(@PathVariable long classroomId, @PathVariable long studentId,
      @PathVariable long attemptId, HttpSession session) {
    return service.attemptReview(session, classroomId, studentId, attemptId);
  }

  @GetMapping("/classes/{classroomId}/evidence-groups")
  public List<EvidenceGroup> evidenceGroups(@PathVariable long classroomId, HttpSession session) {
    return service.evidenceGroups(session, classroomId);
  }

  @GetMapping("/classes/{classroomId}/difficulty-groups")
  public List<DifficultyGroup> difficultyGroups(@PathVariable long classroomId, HttpSession session) {
    return service.difficultyGroups(session, classroomId);
  }

  @GetMapping("/classes/{classroomId}/evidence-groups/{skillCode}/{errorCode}/students/{studentId}/occurrences")
  public List<EvidenceOccurrence> evidenceOccurrences(@PathVariable long classroomId,
      @PathVariable String skillCode, @PathVariable String errorCode, @PathVariable long studentId,
      HttpSession session) {
    return service.evidenceOccurrences(session, classroomId, skillCode, errorCode, studentId);
  }

  @PostMapping("/classes/{classroomId}/recommendations/refresh")
  public List<Recommendation> refreshRecommendations(@PathVariable long classroomId, HttpSession session) {
    return service.refreshRecommendations(session, classroomId);
  }

  @GetMapping("/classes/{classroomId}/recommendations")
  public List<Recommendation> recommendations(@PathVariable long classroomId, HttpSession session) {
    return service.recommendations(session, classroomId);
  }

  @PostMapping("/classes/{classroomId}/recommendations/review-batch")
  @ResponseStatus(HttpStatus.OK)
  public BatchRecommendationReviewResult reviewBatch(@PathVariable long classroomId,
      @Valid @RequestBody BatchRecommendationReview request,
      @RequestParam(defaultValue = "false") boolean confirmedSimilar, HttpSession session) {
    return service.reviewBatch(session, classroomId, request, confirmedSimilar);
  }

  @PostMapping("/recommendations/{recommendationId}/review")
  @ResponseStatus(HttpStatus.OK)
  public RecommendationReviewResult review(@PathVariable long recommendationId,
      @Valid @RequestBody RecommendationReview request,
      @RequestParam(defaultValue = "false") boolean confirmedSimilar, HttpSession session) {
    return service.review(session, recommendationId, request, confirmedSimilar);
  }
}
