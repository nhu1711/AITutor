package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminAuditLogPageResponse;
import com.aitutor.modules.admin.dto.AdminSystemDtos.AdminDashboardSummaryResponse;
import com.aitutor.modules.admin.service.AdminSystemService;
import jakarta.servlet.http.HttpSession;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin")
public class AdminSystemController {
  private final AdminSystemService service;

  public AdminSystemController(AdminSystemService service) {
    this.service = service;
  }

  @GetMapping("/dashboard/summary")
  public AdminDashboardSummaryResponse dashboardSummary(HttpSession session) {
    return service.getDashboardSummary(session);
  }

  @GetMapping("/audit-logs")
  public AdminAuditLogPageResponse auditLogs(
      @RequestParam(required = false) String action,
      @RequestParam(defaultValue = "0") Integer page,
      @RequestParam(defaultValue = "20") Integer size,
      HttpSession session) {
    return service.listAuditLogs(session, action, page, size);
  }
}
