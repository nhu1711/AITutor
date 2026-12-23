package com.aitutor.modules.teacher.controller;

import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssessmentAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateClass;
import com.aitutor.modules.teacher.dto.TeacherRequests.EnrollStudent;
import com.aitutor.modules.teacher.dto.TeacherRequests.UpdatePracticeAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.UpdateClass;
import com.aitutor.modules.teacher.dto.TeacherResponses.Assignment;
import com.aitutor.modules.teacher.dto.TeacherResponses.AssignmentStudentStatus;
import com.aitutor.modules.teacher.dto.TeacherResponses.Classroom;
import com.aitutor.modules.teacher.dto.TeacherResponses.Content;
import com.aitutor.modules.teacher.dto.TeacherResponses.ContentPreview;
import com.aitutor.modules.teacher.dto.TeacherResponses.CurriculumLesson;
import com.aitutor.modules.teacher.dto.TeacherResponses.Grade;
import com.aitutor.modules.teacher.dto.TeacherResponses.MaterialPreview;
import com.aitutor.modules.teacher.dto.TeacherResponses.Student;
import com.aitutor.modules.teacher.service.TeacherCoreService;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("database")
@RequestMapping("/api/v1/teacher")
public class TeacherCoreController {
  private final TeacherCoreService service;

  public TeacherCoreController(TeacherCoreService service) { this.service = service; }

  @GetMapping("/grades")
  public List<Grade> grades(HttpSession session) { return service.grades(session); }

  @GetMapping("/account")
  public com.aitutor.modules.teacher.dto.TeacherResponses.TeacherAccount account(HttpSession session) {
    return service.account(session);
  }

  @GetMapping("/classes")
  public List<Classroom> classes(HttpSession session) { return service.classes(session); }

  @PostMapping("/classes")
  @ResponseStatus(HttpStatus.CREATED)
  public Classroom createClass(@Valid @RequestBody CreateClass request, HttpSession session) {
    return service.createClass(session, request);
  }

  @PutMapping("/classes/{classId}")
  public Classroom updateClass(@PathVariable long classId,
      @Valid @RequestBody UpdateClass request, HttpSession session) {
    return service.updateClass(session, classId, request);
  }

  @GetMapping("/classes/{classId}/students")
  public List<Student> students(@PathVariable long classId, HttpSession session) {
    return service.students(session, classId);
  }

  @PostMapping("/classes/{classId}/students")
  @ResponseStatus(HttpStatus.CREATED)
  public Student enroll(@PathVariable long classId, @Valid @RequestBody EnrollStudent request,
      HttpSession session) {
    return service.enroll(session, classId, request.username());
  }

  @DeleteMapping("/classes/{classId}/students/{studentId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void removeStudent(@PathVariable long classId, @PathVariable long studentId,
      HttpSession session) {
    service.removeStudent(session, classId, studentId);
  }

  @GetMapping("/classes/{classId}/content")
  public List<Content> content(@PathVariable long classId, HttpSession session) {
    return service.content(session, classId);
  }

  @GetMapping("/classes/{classId}/curriculum")
  public List<CurriculumLesson> curriculum(@PathVariable long classId, HttpSession session) {
    return service.curriculum(session, classId);
  }

  @GetMapping("/classes/{classId}/materials/{materialId}/preview")
  public MaterialPreview materialPreview(@PathVariable long classId,
      @PathVariable long materialId, HttpSession session) {
    return service.materialPreview(session, classId, materialId);
  }

  @GetMapping("/classes/{classId}/content/{contentId}/preview")
  public ContentPreview contentPreview(@PathVariable long classId, @PathVariable long contentId,
      @RequestParam String kind, HttpSession session) {
    return service.contentPreview(session, classId, contentId, kind);
  }

  @GetMapping("/classes/{classId}/assignments")
  public List<Assignment> assignments(@PathVariable long classId, HttpSession session) {
    return service.assignments(session, classId);
  }

  @PostMapping("/assignments")
  @ResponseStatus(HttpStatus.CREATED)
  public Assignment createAssignment(@Valid @RequestBody CreateAssignment request,
      @RequestParam(defaultValue = "false") boolean confirmedSimilar, HttpSession session) {
    return service.createAssignment(session, request, confirmedSimilar);
  }

  @PutMapping("/assignments/{assignmentId}")
  public Assignment updatePracticeAssignment(@PathVariable long assignmentId,
      @Valid @RequestBody UpdatePracticeAssignment request,
      @RequestParam(defaultValue = "false") boolean confirmedSimilar, HttpSession session) {
    return service.updatePracticeAssignment(session, assignmentId, request, confirmedSimilar);
  }

  @PostMapping("/assignments/{assignmentId}/close")
  public Assignment closeAssignment(@PathVariable long assignmentId, HttpSession session) {
    return service.closeAssignment(session, assignmentId);
  }

  @PostMapping("/assessments")
  @ResponseStatus(HttpStatus.CREATED)
  public Assignment createAssessment(@Valid @RequestBody CreateAssessmentAssignment request,
      @RequestParam(defaultValue = "false") boolean confirmedSimilar, HttpSession session) {
    return service.createTeacherAssessment(session, request, confirmedSimilar);
  }

  @GetMapping("/assignments/{assignmentId}/students")
  public List<AssignmentStudentStatus> assignmentStatus(@PathVariable long assignmentId,
      HttpSession session) {
    return service.assignmentStatus(session, assignmentId);
  }
}
