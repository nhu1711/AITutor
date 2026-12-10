package com.aitutor.modules.aitutor.controller;

import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorInteractRequest;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorInteractResponse;
import com.aitutor.modules.aitutor.dto.AiTutorDtos.AiTutorStateResponse;
import com.aitutor.modules.aitutor.service.AiTutorService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/learning/practice/runs/{runId}/ai-tutor")
public class AiTutorController {
  private final AiTutorService service;

  public AiTutorController(AiTutorService service) {
    this.service = service;
  }

  @GetMapping
  public AiTutorStateResponse state(@PathVariable String runId, HttpSession session) {
    return service.getState(session, runId);
  }

  @PostMapping("/interact")
  public AiTutorInteractResponse interact(
      @PathVariable String runId,
      @Valid @RequestBody AiTutorInteractRequest request,
      HttpSession session) {
    return service.interact(session, runId, request);
  }

  @PostMapping("/end")
  public AiTutorStateResponse end(@PathVariable String runId, HttpSession session) {
    return service.endSession(session, runId);
  }
}
