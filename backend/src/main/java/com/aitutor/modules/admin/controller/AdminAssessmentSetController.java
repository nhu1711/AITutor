package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.service.AdminAssessmentSetService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin/assessment-sets")
public class AdminAssessmentSetController {
  private final AdminAssessmentSetService service;
  public AdminAssessmentSetController(AdminAssessmentSetService service) { this.service=service; }
  public record Reorder(@NotEmpty @Size(max=50) List<@NotNull @Positive Long> versionIds) {}
  @GetMapping public List<Map<String,Object>> list(HttpSession session) { return service.list(session); }
  @GetMapping("/{id}/questions") public List<Map<String,Object>> questions(HttpSession session,@PathVariable long id) { return service.questions(session,id); }
  @PostMapping("/{id}/clone") public Map<String,Long> cloneDraft(HttpSession session,@PathVariable long id) { return Map.of("id",service.cloneDraft(session,id)); }
  @PutMapping("/{id}/questions") public void reorder(HttpSession session,@PathVariable long id,@Valid @RequestBody Reorder body) { service.reorder(session,id,body.versionIds()); }
  @PostMapping("/{id}/publish") public void publish(HttpSession session,@PathVariable long id) { service.publish(session,id); }
  @PostMapping("/{id}/select") public void select(HttpSession session,@PathVariable long id) { service.select(session,id); }
}
