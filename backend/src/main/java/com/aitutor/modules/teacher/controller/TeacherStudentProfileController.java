package com.aitutor.modules.teacher.controller;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.learning.service.StudentProfileService;
import com.aitutor.modules.teacher.repository.TeacherInsightsRepository;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("database")
@RequestMapping("/api/v1/teacher/classes/{classId}/students/{studentId}/profile")
public class TeacherStudentProfileController {
  private final StudentProfileService profiles;
  private final TeacherLearningRepository access;
  private final TeacherInsightsRepository classes;
  private final TeacherCoreRepository core;

  public TeacherStudentProfileController(StudentProfileService profiles, TeacherLearningRepository access,
      TeacherInsightsRepository classes, TeacherCoreRepository core) {
    this.profiles = profiles; this.access = access; this.classes = classes; this.core = core;
  }

  private void authorize(HttpSession session, long classId, long studentId) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    long teacherId = number.longValue();
    if (!access.activeTeacher(teacherId) || !classes.ownsClass(teacherId, classId)
        || !classes.studentInClass(classId, studentId))
      throw new AccountAccessDeniedException("Student data is unavailable");
  }

  @GetMapping("/account")
  public StudentProfileService.Account account(@PathVariable long classId, @PathVariable long studentId, HttpSession session) {
    authorize(session, classId, studentId);
    var account = profiles.account(studentId);
    long teacherId = ((Number) session.getAttribute("userId")).longValue();
    var classroom = core.classroom(teacherId, classId, false);
    String name = (String) classroom.get("name");
    String teacherName = core.teacherName(teacherId);
    return new StudentProfileService.Account(null, account.fullName(), account.gradeName(), name, teacherName,
        List.of(new StudentProfileService.ClassroomTeacher(name, teacherName)));
  }

  @GetMapping("/skills")
  public List<StudentProfileService.Skill> skills(@PathVariable long classId, @PathVariable long studentId, HttpSession session) {
    authorize(session, classId, studentId); return profiles.skills(studentId);
  }

  @GetMapping("/history")
  public StudentProfileService.Page<StudentProfileService.Activity> history(@PathVariable long classId, @PathVariable long studentId,
      @RequestParam(defaultValue="ALL") String type, @RequestParam(required=false) Integer grade,
      @RequestParam(required=false) String subject, @RequestParam(required=false) String topic,
      @RequestParam(required=false) String skill, @RequestParam(defaultValue="0") int page, HttpSession session) {
    authorize(session, classId, studentId); return profiles.history(studentId, type, grade, subject, topic, skill, page);
  }

  @GetMapping("/practice/{id}")
  public StudentProfileService.PracticeDetail practice(@PathVariable long classId, @PathVariable long studentId, @PathVariable long id, HttpSession session) {
    authorize(session, classId, studentId); return profiles.practice(studentId, id);
  }

  @GetMapping("/assessment/{id}")
  public StudentProfileService.AssessmentDetail assessment(@PathVariable long classId, @PathVariable long studentId, @PathVariable long id, HttpSession session) {
    authorize(session, classId, studentId); return profiles.assessment(studentId, id);
  }

  @GetMapping("/skills/{code}/history")
  public StudentProfileService.Page<StudentProfileService.HistoryItem> skillHistory(@PathVariable long classId, @PathVariable long studentId,
      @PathVariable String code, @RequestParam(defaultValue="0") int page, HttpSession session) {
    authorize(session, classId, studentId); return profiles.skillHistory(studentId, code, page);
  }
}
