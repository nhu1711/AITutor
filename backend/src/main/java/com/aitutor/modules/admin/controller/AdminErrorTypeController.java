package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminErrorDtos.AdminErrorType;
import com.aitutor.modules.admin.dto.AdminErrorDtos.AdminSkillOption;
import com.aitutor.modules.admin.dto.AdminErrorDtos.CreateErrorTypeRequest;
import com.aitutor.modules.admin.dto.AdminErrorDtos.UpdateErrorTypeRequest;
import com.aitutor.modules.admin.dto.AdminErrorDtos.UpdateErrorTypeSkillsRequest;
import com.aitutor.modules.admin.service.AdminErrorTypeService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/v1/admin/error-types")
public class AdminErrorTypeController {
  private final AdminErrorTypeService service;

  public AdminErrorTypeController(AdminErrorTypeService service) {
    this.service = service;
  }

  @GetMapping
  public List<AdminErrorType> list(HttpSession session) {
    return service.list(session);
  }

  @GetMapping("/skills")
  public List<AdminSkillOption> skills(HttpSession session) {
    return service.skills(session);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public AdminErrorType create(
      @Valid @RequestBody CreateErrorTypeRequest request, HttpSession session) {
    return service.create(session, request);
  }

  @PutMapping("/{id}")
  public AdminErrorType update(
      @PathVariable long id,
      @Valid @RequestBody UpdateErrorTypeRequest request,
      HttpSession session) {
    return service.update(session, id, request);
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable long id, HttpSession session) {
    service.delete(session, id);
  }

  @PutMapping("/{id}/skills")
  public AdminErrorType replaceSkills(
      @PathVariable long id,
      @Valid @RequestBody UpdateErrorTypeSkillsRequest request,
      HttpSession session) {
    return service.replaceSkills(session, id, request);
  }
}
