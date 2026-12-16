package com.aitutor.modules.admin.controller;

import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigCurrentResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorConfigVersionItem;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorMetricsResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.AiTutorTokenUsageResponse;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.EmergencyDisableRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.RestoreDefaultsRequest;
import com.aitutor.modules.admin.dto.AdminAiTutorConfigDtos.UpdateAiTutorConfigRequest;
import com.aitutor.modules.admin.service.AdminAiTutorConfigService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/admin/ai-tutor-config")
public class AdminAiTutorConfigController {
  private final AdminAiTutorConfigService service;

  public AdminAiTutorConfigController(AdminAiTutorConfigService service) {
    this.service = service;
  }

  @GetMapping("/current")
  public AiTutorConfigCurrentResponse current(HttpSession session) {
    return service.getCurrent(session);
  }

  @GetMapping("/history")
  public List<AiTutorConfigVersionItem> history(HttpSession session) {
    return service.listHistory(session);
  }

  @GetMapping("/metrics")
  public AiTutorMetricsResponse metrics(HttpSession session) {
    return service.getMetrics(session);
  }

  @GetMapping("/token-usage")
  public AiTutorTokenUsageResponse tokenUsage(
      @RequestParam(defaultValue = "desc") String sort,
      @RequestParam(defaultValue = "50") Integer limit,
      HttpSession session) {
    return service.getTokenUsage(session, sort, limit);
  }

  @GetMapping("/versions/{versionNumber}")
  public AiTutorConfigVersionItem version(
      @PathVariable int versionNumber, HttpSession session) {
    return service.getVersion(session, versionNumber);
  }

  @PutMapping
  public AiTutorConfigVersionItem update(
      @Valid @RequestBody UpdateAiTutorConfigRequest request, HttpSession session) {
    return service.update(session, request);
  }

  @PostMapping("/restore-defaults")
  public AiTutorConfigVersionItem restoreDefaults(
      @Valid @RequestBody RestoreDefaultsRequest request, HttpSession session) {
    return service.restoreDefaults(session, request);
  }

  @PostMapping("/emergency-disable")
  public AiTutorConfigVersionItem emergencyDisable(
      @Valid @RequestBody EmergencyDisableRequest request, HttpSession session) {
    return service.emergencyDisable(session, request);
  }
}
