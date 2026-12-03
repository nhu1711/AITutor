package com.aitutor.modules.learning.controller;

import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.StudentProfileService;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("database")
@RequestMapping("/api/v1/learning/profile")
public class StudentProfileController {
  private final StudentProfileService service;
  private final CurriculumLearningService curriculum;
  public StudentProfileController(StudentProfileService service,CurriculumLearningService curriculum) { this.service=service; this.curriculum=curriculum; }
  @GetMapping("/account") public StudentProfileService.Account account(HttpSession session) { return service.account(curriculum.student(session)); }
  @GetMapping("/history") public StudentProfileService.Page<StudentProfileService.Activity> history(@RequestParam(defaultValue="ALL") String type,@RequestParam(defaultValue="0") int page,HttpSession session) { return service.history(curriculum.student(session),type,page); }
  @GetMapping("/practice/{id}") public StudentProfileService.PracticeDetail practice(@PathVariable long id,HttpSession session) { return service.practice(curriculum.student(session),id); }
  @GetMapping("/assessment/{id}") public StudentProfileService.AssessmentDetail assessment(@PathVariable long id,HttpSession session) { return service.assessment(curriculum.student(session),id); }
  @GetMapping("/skills") public List<StudentProfileService.Skill> skills(HttpSession session) { return service.skills(curriculum.student(session)); }
  @GetMapping("/skills/{code}/history") public StudentProfileService.Page<StudentProfileService.HistoryItem> skillHistory(@PathVariable String code,@RequestParam(defaultValue="0") int page,HttpSession session) { return service.skillHistory(curriculum.student(session),code,page); }
}
