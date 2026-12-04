package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminMaterialDtos.AdminMaterialItem;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.CreateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.MaterialReferences;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialRequest;
import com.aitutor.modules.admin.dto.AdminMaterialDtos.UpdateMaterialStatusRequest;
import com.aitutor.modules.admin.service.AdminMaterialService;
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
@RequestMapping("/api/v1/admin/materials")
public class AdminMaterialController {
  private final AdminMaterialService service;

  public AdminMaterialController(AdminMaterialService service) {
    this.service = service;
  }

  @GetMapping
  public List<AdminMaterialItem> list(HttpSession session) {
    return service.list(session);
  }

  @GetMapping("/references")
  public MaterialReferences references(HttpSession session) {
    return service.references(session);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public AdminMaterialItem create(
      @Valid @RequestBody CreateMaterialRequest request, HttpSession session) {
    return service.create(session, request);
  }

  @PutMapping("/{id}")
  public AdminMaterialItem update(
      @PathVariable long id,
      @Valid @RequestBody UpdateMaterialRequest request,
      HttpSession session) {
    return service.update(session, id, request);
  }

  @PatchMapping("/{id}/status")
  public AdminMaterialItem updateStatus(
      @PathVariable long id,
      @Valid @RequestBody UpdateMaterialStatusRequest request,
      HttpSession session) {
    return service.updateStatus(session, id, request);
  }
}
