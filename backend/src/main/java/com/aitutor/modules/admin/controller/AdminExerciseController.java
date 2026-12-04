package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminExerciseDtos.AdminExerciseItem;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CloneExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateDraftVersionRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.CreateExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ExerciseReferences;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.UpdateDraftExerciseRequest;
import com.aitutor.modules.admin.dto.AdminExerciseDtos.ValidationResult;
import com.aitutor.modules.admin.service.AdminExerciseService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin/exercises")
public class AdminExerciseController {
  private final AdminExerciseService service;

  public AdminExerciseController(AdminExerciseService service) {
    this.service = service;
  }

  @GetMapping
  public List<AdminExerciseItem> list(HttpSession session) {
    return service.list(session);
  }

  @GetMapping("/references")
  public ExerciseReferences references(HttpSession session) {
    return service.references(session);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public AdminExerciseItem create(
      @Valid @RequestBody CreateExerciseRequest request, HttpSession session) {
    return service.create(session, request);
  }

  @PutMapping("/{id}")
  public AdminExerciseItem updateDraft(
      @PathVariable long id,
      @Valid @RequestBody UpdateDraftExerciseRequest request,
      HttpSession session) {
    return service.updateDraft(session, id, request);
  }

  @PostMapping("/{id}/versions")
  @ResponseStatus(HttpStatus.CREATED)
  public AdminExerciseItem createDraftVersion(
      @PathVariable long id,
      @Valid @RequestBody CreateDraftVersionRequest request,
      HttpSession session) {
    return service.createDraftVersion(session, id, request);
  }

  @PostMapping("/{id}/versions/{versionId}/validate")
  public ValidationResult validateVersion(
      @PathVariable long id, @PathVariable long versionId, HttpSession session) {
    return service.validateVersion(session, id, versionId);
  }

  @PostMapping("/{id}/clone")
  @ResponseStatus(HttpStatus.CREATED)
  public AdminExerciseItem cloneToDraft(
      @PathVariable long id,
      @Valid @RequestBody CloneExerciseRequest request,
      HttpSession session) {
    return service.cloneToDraft(session, id, request);
  }

  @PatchMapping("/{id}/archive")
  public AdminExerciseItem archive(@PathVariable long id, HttpSession session) {
    return service.archive(session, id);
  }
}
