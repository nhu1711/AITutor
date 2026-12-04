package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateLessonRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateOutcomeRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateSkillRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateSubjectRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CreateTopicRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.CurriculumOverview;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.LessonItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.OutcomeItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.SkillItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.SubjectItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.TopicItem;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateLessonRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateOutcomeRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSkillRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateSubjectRequest;
import com.aitutor.modules.admin.dto.AdminCurriculumDtos.UpdateTopicRequest;
import com.aitutor.modules.admin.service.AdminCurriculumService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin/curriculum")
public class AdminCurriculumController {
  private final AdminCurriculumService service;

  public AdminCurriculumController(AdminCurriculumService service) {
    this.service = service;
  }

  @GetMapping("/overview")
  public CurriculumOverview overview(HttpSession session) {
    return service.overview(session);
  }

  @PostMapping("/subjects")
  @ResponseStatus(HttpStatus.CREATED)
  public SubjectItem createSubject(
      @Valid @RequestBody CreateSubjectRequest request, HttpSession session) {
    return service.createSubject(session, request);
  }

  @PutMapping("/subjects/{id}")
  public SubjectItem updateSubject(
      @PathVariable long id,
      @Valid @RequestBody UpdateSubjectRequest request,
      HttpSession session) {
    return service.updateSubject(session, id, request);
  }

  @PostMapping("/topics")
  @ResponseStatus(HttpStatus.CREATED)
  public TopicItem createTopic(
      @Valid @RequestBody CreateTopicRequest request, HttpSession session) {
    return service.createTopic(session, request);
  }

  @PutMapping("/topics/{id}")
  public TopicItem updateTopic(
      @PathVariable long id,
      @Valid @RequestBody UpdateTopicRequest request,
      HttpSession session) {
    return service.updateTopic(session, id, request);
  }

  @PostMapping("/outcomes")
  @ResponseStatus(HttpStatus.CREATED)
  public OutcomeItem createOutcome(
      @Valid @RequestBody CreateOutcomeRequest request, HttpSession session) {
    return service.createOutcome(session, request);
  }

  @PutMapping("/outcomes/{id}")
  public OutcomeItem updateOutcome(
      @PathVariable long id,
      @Valid @RequestBody UpdateOutcomeRequest request,
      HttpSession session) {
    return service.updateOutcome(session, id, request);
  }

  @PostMapping("/skills")
  @ResponseStatus(HttpStatus.CREATED)
  public SkillItem createSkill(
      @Valid @RequestBody CreateSkillRequest request, HttpSession session) {
    return service.createSkill(session, request);
  }

  @PutMapping("/skills/{id}")
  public SkillItem updateSkill(
      @PathVariable long id,
      @Valid @RequestBody UpdateSkillRequest request,
      HttpSession session) {
    return service.updateSkill(session, id, request);
  }

  @PostMapping("/lessons")
  @ResponseStatus(HttpStatus.CREATED)
  public LessonItem createLesson(
      @Valid @RequestBody CreateLessonRequest request, HttpSession session) {
    return service.createLesson(session, request);
  }

  @PutMapping("/lessons/{id}")
  public LessonItem updateLesson(
      @PathVariable long id,
      @Valid @RequestBody UpdateLessonRequest request,
      HttpSession session) {
    return service.updateLesson(session, id, request);
  }
}
