package com.aitutor.modules.parent.controller;

import com.aitutor.modules.parent.dto.ParentDtos.Activity;
import com.aitutor.modules.parent.dto.ParentDtos.Assignment;
import com.aitutor.modules.parent.dto.ParentDtos.AssignmentDetail;
import com.aitutor.modules.parent.dto.ParentDtos.Child;
import com.aitutor.modules.parent.dto.ParentDtos.LinkCode;
import com.aitutor.modules.parent.dto.ParentDtos.Progress;
import com.aitutor.modules.parent.dto.ParentDtos.Report;
import com.aitutor.modules.parent.dto.ParentDtos.SkillHistory;
import com.aitutor.modules.parent.service.ParentLinkService;
import com.aitutor.modules.auth.security.AuthRateLimiter;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/parent")
public class ParentController {
  private final ParentLinkService service;
  private final AuthRateLimiter rateLimiter;

  public ParentController(ParentLinkService service, AuthRateLimiter rateLimiter) {
    this.service = service;
    this.rateLimiter = rateLimiter;
  }

  @PostMapping("/link-code")
  @ResponseStatus(HttpStatus.CREATED)
  public LinkCode issueLinkCode(HttpSession session, HttpServletRequest request) {
    rateLimiter.check("parent-link-code", request.getRemoteAddr(), 8, 3600);
    return service.issueCode(session);
  }

  @PostMapping("/links")
  @ResponseStatus(HttpStatus.CREATED)
  public Child link(@Valid @RequestBody LinkRequest request, HttpSession session, HttpServletRequest httpRequest) {
    rateLimiter.check("parent-link-redeem", httpRequest.getRemoteAddr(), 10, 900);
    return service.redeemCode(session, request.code());
  }

  @GetMapping("/children")
  public List<Child> children(HttpSession session) { return service.children(session); }

  @DeleteMapping("/children/{studentId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void unlink(@PathVariable long studentId, HttpSession session) { service.unlink(session, studentId); }

  @GetMapping("/children/{studentId}/progress")
  public Progress progress(@PathVariable long studentId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(required = false) String timeZone, HttpSession session) {
    return service.progress(session, studentId, from, to, timeZone);
  }

  @GetMapping("/children/{studentId}/activities")
  public List<Activity> activities(@PathVariable long studentId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(required = false) String timeZone, HttpSession session) {
    return service.activities(session, studentId, from, to, timeZone);
  }

  @GetMapping("/children/{studentId}/assignments")
  public List<Assignment> assignments(@PathVariable long studentId, HttpSession session) {
    return service.assignments(session, studentId);
  }

  @GetMapping("/children/{studentId}/assignments/{assignmentId}")
  public AssignmentDetail assignmentDetail(@PathVariable long studentId,
      @PathVariable long assignmentId, HttpSession session) {
    return service.assignmentDetail(session, studentId, assignmentId);
  }

  @GetMapping("/children/{studentId}/report")
  public Report report(@PathVariable long studentId,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(required = false) String timeZone, HttpSession session) {
    return service.report(session, studentId, from, to, timeZone);
  }

  @GetMapping("/children/{studentId}/skills/{skillCode}/history")
  public SkillHistory skillHistory(@PathVariable long studentId, @PathVariable String skillCode,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @RequestParam(required = false) String timeZone, HttpSession session) {
    return service.skillHistory(session, studentId, skillCode, from, to, timeZone);
  }

  public record LinkRequest(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String code) {}
}
