package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminUserDtos.AdminUserSummary;
import com.aitutor.modules.admin.dto.AdminUserDtos.ReviewTeacherRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserRoleRequest;
import com.aitutor.modules.admin.dto.AdminUserDtos.UpdateUserStatusRequest;
import com.aitutor.modules.admin.service.AdminUserService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin/users")
public class AdminUserController {
  private final AdminUserService service;

  public AdminUserController(AdminUserService service) {
    this.service = service;
  }

  @GetMapping
  public List<AdminUserSummary> list(
      @RequestParam(required = false) String role,
      @RequestParam(required = false) String status,
      @RequestParam(required = false) String teacherApprovalStatus,
      @RequestParam(name = "q", required = false) String query,
      HttpSession session) {
    return service.listUsers(session, role, status, teacherApprovalStatus, query);
  }

  @PatchMapping("/{id}/status")
  public AdminUserSummary updateStatus(
      @PathVariable long id,
      @Valid @RequestBody UpdateUserStatusRequest request,
      HttpSession session) {
    return service.updateStatus(session, id, request);
  }

  @PostMapping("/{id}/teacher-approval")
  public AdminUserSummary reviewTeacher(
      @PathVariable long id,
      @Valid @RequestBody ReviewTeacherRequest request,
      HttpSession session) {
    return service.reviewTeacher(session, id, request);
  }

  @PatchMapping("/{id}/role")
  public AdminUserSummary updateRole(
      @PathVariable long id,
      @Valid @RequestBody UpdateUserRoleRequest request,
      HttpSession session) {
    return service.updateRole(session, id, request);
  }
}
