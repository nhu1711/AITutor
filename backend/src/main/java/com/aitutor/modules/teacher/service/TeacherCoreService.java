package com.aitutor.modules.teacher.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateAssessmentAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.CreateClass;
import com.aitutor.modules.teacher.dto.TeacherRequests.UpdatePracticeAssignment;
import com.aitutor.modules.teacher.dto.TeacherRequests.UpdateClass;
import com.aitutor.modules.teacher.dto.TeacherResponses.Assignment;
import com.aitutor.modules.teacher.dto.TeacherResponses.AssignmentStudentStatus;
import com.aitutor.modules.teacher.dto.TeacherResponses.Classroom;
import com.aitutor.modules.teacher.dto.TeacherResponses.Content;
import com.aitutor.modules.teacher.dto.TeacherResponses.ContentPreview;
import com.aitutor.modules.teacher.dto.TeacherResponses.CurriculumLesson;
import com.aitutor.modules.teacher.dto.TeacherResponses.ExerciseQuestionPreview;
import com.aitutor.modules.teacher.dto.TeacherResponses.Grade;
import com.aitutor.modules.teacher.dto.TeacherResponses.MaterialComponent;
import com.aitutor.modules.teacher.dto.TeacherResponses.MaterialPreview;
import com.aitutor.modules.teacher.dto.TeacherResponses.Student;
import com.aitutor.modules.teacher.dto.TeacherResponses.StudentAssignment;
import com.aitutor.modules.teacher.repository.TeacherCoreRepository;
import com.aitutor.modules.teacher.repository.AssignmentLearningRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import java.time.Instant;
import java.time.Duration;
import java.util.Date;
import java.util.HashSet;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class TeacherCoreService {
  private final TeacherCoreRepository repo;
  private final TeacherLearningRepository access;
  private final CurriculumLearningService studentAccess;
  private final AssignmentLearningRepository assignmentLearning;
  private final ObjectMapper json = new ObjectMapper();

  public TeacherCoreService(TeacherCoreRepository repo, TeacherLearningRepository access,
      CurriculumLearningService studentAccess,
      AssignmentLearningRepository assignmentLearning) {
    this.repo = repo;
    this.access = access;
    this.studentAccess = studentAccess;
    this.assignmentLearning = assignmentLearning;
  }

  private long teacher(HttpSession session) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    long teacherId = number.longValue();
    if (!access.activeTeacher(teacherId))
      throw new AccountAccessDeniedException("Teacher access required");
    return teacherId;
  }

  private Map<String, Object> ownedClass(long teacherId, long classroomId, boolean lock) {
    var row = repo.classroom(teacherId, classroomId, lock);
    if (row == null) throw new AccountAccessDeniedException("Classroom is unavailable");
    return row;
  }

  private String schoolYear(String value) {
    if (value == null || value.isBlank()) return null;
    if (!value.matches("\\d{4}-\\d{4}"))
      throw new IllegalArgumentException("Năm học phải có dạng YYYY-YYYY.");
    int first = Integer.parseInt(value.substring(0, 4));
    int last = Integer.parseInt(value.substring(5));
    if (last != first + 1) throw new IllegalArgumentException("Năm học chưa hợp lệ.");
    return value;
  }

  private Classroom classroom(Map<String, Object> row) {
    return new Classroom(((Number) row.get("id")).longValue(), String.valueOf(row.get("name")),
        String.valueOf(row.get("class_code")), ((Number) row.get("grade_id")).longValue(),
        (String) row.get("school_year"),
        row.get("student_count") == null ? 0 : ((Number) row.get("student_count")).intValue());
  }

  @Transactional(readOnly = true)
  public List<Classroom> classes(HttpSession session) {
    return repo.classrooms(teacher(session)).stream().map(this::classroom).toList();
  }

  @Transactional(readOnly = true)
  public com.aitutor.modules.teacher.dto.TeacherResponses.TeacherAccount account(HttpSession session) {
    return new com.aitutor.modules.teacher.dto.TeacherResponses.TeacherAccount(repo.teacherName(teacher(session)));
  }

  @Transactional(readOnly = true)
  public List<Grade> grades(HttpSession session) {
    teacher(session);
    return repo.grades().stream().map(row -> new Grade(
        ((Number) row.get("id")).longValue(), String.valueOf(row.get("name")))).toList();
  }

  @Transactional
  public Classroom createClass(HttpSession session, CreateClass request) {
    long teacherId = teacher(session);
    if (!repo.gradeExists(request.gradeId())) throw new IllegalArgumentException("Khối lớp không tồn tại.");
    String code = "C-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    long id = repo.createClass(teacherId, request.name().trim(), request.gradeId(), code,
        schoolYear(request.schoolYear()));
    return classroom(ownedClass(teacherId, id, false));
  }

  @Transactional
  public Classroom updateClass(HttpSession session, long classId, UpdateClass request) {
    long teacherId = teacher(session);
    ownedClass(teacherId, classId, true);
    repo.updateClass(classId, request.name().trim(), schoolYear(request.schoolYear()));
    return classroom(ownedClass(teacherId, classId, false));
  }

  @Transactional(readOnly = true)
  public List<Student> students(HttpSession session, long classId) {
    long teacherId = teacher(session);
    ownedClass(teacherId, classId, false);
    return repo.students(classId).stream().map(row -> new Student(
        ((Number) row.get("id")).longValue(), String.valueOf(row.get("username")),
        String.valueOf(row.get("full_name")), nullableLong(row.get("grade_id")))).toList();
  }

  @Transactional
  public Student enroll(HttpSession session, long classId, String username) {
    long teacherId = teacher(session);
    ownedClass(teacherId, classId, true);
    var student = repo.activeStudent(username.trim());
    if (student == null)
      throw new IllegalArgumentException("Không tìm thấy tài khoản học sinh đang hoạt động.");
    long studentId = ((Number) student.get("id")).longValue();
    repo.enroll(classId, studentId);
    return new Student(studentId, String.valueOf(student.get("username")),
        String.valueOf(student.get("full_name")), nullableLong(student.get("grade_id")));
  }

  @Transactional
  public void removeStudent(HttpSession session, long classId, long studentId) {
    long teacherId = teacher(session);
    ownedClass(teacherId, classId, true);
    if (!repo.enrolled(classId, studentId)) throw new IllegalArgumentException("Học sinh không thuộc lớp.");
    // Keep submitted and in-progress learning data. Work the student already started on a still-open
    // assignment blocks removal; untouched open assignments are withdrawn with the roster entry.
    if (repo.hasOpenAssignment(classId, studentId))
      throw new IllegalArgumentException("Học sinh đang làm dở bài được giao còn hạn. Hãy chờ em hoàn thành hoặc đóng bài trước khi xoá khỏi lớp.");
    repo.removeStudent(classId, studentId);
  }

  @Transactional(readOnly = true)
  public List<Content> content(HttpSession session, long classId) {
    long teacherId = teacher(session);
    long gradeId = ((Number) ownedClass(teacherId, classId, false).get("grade_id")).longValue();
    return repo.content(gradeId).stream().filter(row -> {
      long id = ((Number) row.get("id")).longValue();
      return switch (String.valueOf(row.get("kind"))) {
        case "EXERCISE" -> repo.approvedExercise(id, gradeId);
        case "ASSESSMENT" -> repo.publishedAssessment(id, gradeId, teacherId);
        default -> true;
      };
    }).map(row -> new Content(
        ((Number) row.get("id")).longValue(),
        String.valueOf(row.get("kind")),
        (String) row.get("code"),
        String.valueOf(row.get("title")),
        ((Number) row.get("grade_id")).longValue(),
        (String) row.get("subject_name"),
        (String) row.get("topic_name"),
        (String) row.get("lesson_code"),
        (String) row.get("lesson_title"),
        (String) row.get("skill_code"),
        (String) row.get("skill_name"),
        (String) row.get("exercise_type"),
        (String) row.get("active_set_code"),
        nullableInt(row.get("active_set_version")))).toList();
  }

  @Transactional(readOnly = true)
  public List<CurriculumLesson> curriculum(HttpSession session, long classId) {
    long teacherId = teacher(session);
    long gradeId = ((Number) ownedClass(teacherId, classId, false).get("grade_id")).longValue();
    return repo.curriculum(gradeId).stream().map(row -> new CurriculumLesson(
        ((Number) row.get("id")).longValue(), String.valueOf(row.get("code")),
        String.valueOf(row.get("title")), String.valueOf(row.get("subject_name")),
        String.valueOf(row.get("topic_name")))).toList();
  }

  @Transactional(readOnly = true)
  public MaterialPreview materialPreview(HttpSession session, long classId, long materialId) {
    long teacherId = teacher(session);
    long gradeId = ((Number) ownedClass(teacherId, classId, false).get("grade_id")).longValue();
    var material = repo.approvedMaterial(gradeId, materialId);
    if (material == null) throw new IllegalArgumentException("Học liệu không còn khả dụng cho lớp.");
    var components = repo.materialComponents(materialId).stream().map(row ->
        new MaterialComponent(String.valueOf(row.get("component_type")),
            ((Number) row.get("order_index")).intValue(), (String) row.get("text"),
            (String) row.get("storage_url"), (String) row.get("alt_text"),
            (String) row.get("transcript"))).toList();
    return new MaterialPreview(materialId, String.valueOf(material.get("code")),
        String.valueOf(material.get("title")), String.valueOf(material.get("material_type")),
        (String) material.get("description"), components);
  }

  @Transactional(readOnly = true)
  public ContentPreview contentPreview(HttpSession session, long classId, long contentId,
      String kind) {
    long teacherId = teacher(session);
    long gradeId = ((Number) ownedClass(teacherId, classId, false).get("grade_id")).longValue();
    List<Map<String, Object>> rows;
    if ("EXERCISE".equals(kind)) {
      if (!repo.approvedExercise(contentId, gradeId))
        throw new IllegalArgumentException("Bài tập không còn khả dụng cho lớp.");
      rows = repo.exerciseQuestionPreview(contentId, gradeId);
    } else if ("ASSESSMENT".equals(kind)) {
      if (!repo.publishedAssessment(contentId, gradeId, teacherId))
        throw new IllegalArgumentException("Bài đánh giá không còn khả dụng cho lớp.");
      rows = repo.assessmentQuestionPreviews(contentId);
    } else {
      throw new IllegalArgumentException("Loại nội dung xem trước không hợp lệ.");
    }
    if (rows.isEmpty()) throw new IllegalArgumentException("Nội dung chưa có câu hỏi đã xuất bản để xem trước.");
    var questions = rows.stream().map(row -> new ExerciseQuestionPreview(
        ((Number) row.get("id")).longValue(), String.valueOf(row.get("code")),
        String.valueOf(row.get("title")), ((Number) row.get("version_number")).intValue(),
        parseQuestion(row.get("question_json")))).toList();
    return new ContentPreview(contentId, kind, String.valueOf(rows.get(0).get("content_title")), questions);
  }

  private JsonNode parseQuestion(Object value) {
    try {
      return json.readTree(String.valueOf(value));
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Stored question data is invalid", e);
    }
  }

  @Transactional
  public Assignment createAssignment(HttpSession session, CreateAssignment request) {
    return createAssignment(session, request, false);
  }

  @Transactional
  public Assignment createAssignment(HttpSession session, CreateAssignment request,
      boolean confirmedSimilar) {
    long teacherId = teacher(session);
    var classroom = ownedClass(teacherId, request.classroomId(), true);
    if (!"PRACTICE".equals(request.kind()) && !"ASSESSMENT".equals(request.kind()))
      throw new IllegalArgumentException("Loại bài giao chưa hợp lệ.");
    if (new HashSet<>(request.contentIds()).size() != request.contentIds().size()
        || new HashSet<>(request.studentIds()).size() != request.studentIds().size())
      throw new IllegalArgumentException("Danh sách nội dung hoặc học sinh bị trùng.");
    if ("ASSESSMENT".equals(request.kind()) && request.contentIds().size() != 1)
      throw new IllegalArgumentException("Mỗi bài giao đánh giá cần đúng một bài đánh giá.");
    Instant start = request.availableFrom();
    Instant due = request.dueAt();
    if ("ASSESSMENT".equals(request.kind()) && due == null)
      throw new IllegalArgumentException("Bài đánh giá cần hạn hoàn thành.");
    if (due != null && !due.isAfter(Instant.now()))
      throw new IllegalArgumentException("Hạn hoàn thành phải ở tương lai.");
    if (due != null && !due.isAfter(start == null ? Instant.now() : start))
      throw new IllegalArgumentException("Hạn hoàn thành phải sau thời gian bắt đầu.");
    long gradeId = ((Number) classroom.get("grade_id")).longValue();
    for (long contentId : request.contentIds()) {
      boolean available = "PRACTICE".equals(request.kind())
          ? repo.approvedExercise(contentId, gradeId)
          : repo.publishedAssessment(contentId, gradeId, teacherId);
      if (!available) throw new IllegalArgumentException("Nội dung không còn khả dụng cho lớp.");
    }
    for (long studentId : request.studentIds()) {
      if (!repo.enrolled(request.classroomId(), studentId))
        throw new AccountAccessDeniedException("Student is not in this classroom");
    }
    String similarWarning = similarAssignmentWarning(teacherId, request);
    if (similarWarning != null && !confirmedSimilar)
      throw new SimilarAssignmentException(similarWarning);
    long id = repo.createAssignment(teacherId, request.classroomId(), request.title().trim(),
        request.description(), request.kind(), start, due);
    int order = 0;
    for (long contentId : request.contentIds()) repo.addItem(id, request.kind(), contentId, ++order);
    for (long studentId : request.studentIds()) repo.assignStudent(id, studentId);
    return assignment(teacherId, id);
  }

  @Transactional
  public Assignment updatePracticeAssignment(HttpSession session, long assignmentId,
      UpdatePracticeAssignment request) {
    return updatePracticeAssignment(session, assignmentId, request, false);
  }

  @Transactional
  public Assignment updatePracticeAssignment(HttpSession session, long assignmentId,
      UpdatePracticeAssignment request, boolean confirmedSimilar) {
    long teacherId = teacher(session);
    var current = repo.assignment(teacherId, assignmentId, true);
    if (current == null) throw new AccountAccessDeniedException("Assignment is unavailable");
    if (!"PRACTICE".equals(current.get("assignment_type")))
      throw new IllegalArgumentException("Chỉ có thể chỉnh sửa bài luyện tập tại đây.");
    if (!"PUBLISHED".equals(current.get("status")))
      throw new IllegalArgumentException("Bài đã ngừng giao và không thể chỉnh sửa.");
    if (new HashSet<>(request.contentIds()).size() != request.contentIds().size()
        || new HashSet<>(request.studentIds()).size() != request.studentIds().size())
      throw new IllegalArgumentException("Danh sách nội dung hoặc học sinh bị trùng.");

    var classroom = ownedClass(teacherId, request.classroomId(), true);
    long existingClassroomId = ((Number) current.get("classroom_id")).longValue();
    if (existingClassroomId != request.classroomId())
      throw new IllegalArgumentException("Không thể chuyển bài đã giao sang lớp khác.");
    long gradeId = ((Number) classroom.get("grade_id")).longValue();
    for (long exerciseId : request.contentIds()) {
      if (!repo.approvedExercise(exerciseId, gradeId))
        throw new IllegalArgumentException("Nội dung không còn khả dụng cho lớp.");
    }
    for (long studentId : request.studentIds()) {
      if (!repo.enrolled(request.classroomId(), studentId))
        throw new AccountAccessDeniedException("Student is not in this classroom");
    }
    Instant now = Instant.now();
    if (request.dueAt() != null && !request.dueAt().isAfter(now))
      throw new IllegalArgumentException("Hạn hoàn thành phải ở tương lai.");
    if (request.dueAt() != null
        && !request.dueAt().isAfter(request.availableFrom() == null ? now : request.availableFrom()))
      throw new IllegalArgumentException("Hạn hoàn thành phải sau thời gian bắt đầu.");

    List<Long> currentContentIds = repo.itemIds(assignmentId, "PRACTICE");
    List<Long> currentStudentIds = repo.assignedStudentIds(assignmentId);
    boolean contentChanged = !currentContentIds.equals(request.contentIds());
    boolean recipientsChanged = !currentStudentIds.equals(
        request.studentIds().stream().sorted().toList());
    boolean hasHistory = repo.hasLearningHistory(assignmentId);
    boolean scheduleChanged = !java.util.Objects.equals(time(current.get("available_from")),
        request.availableFrom()) || !java.util.Objects.equals(time(current.get("due_at")),
            request.dueAt());
    if (hasHistory && (contentChanged || recipientsChanged || scheduleChanged))
      throw new IllegalArgumentException(
          "Không thể thay đổi nội dung, người nhận hoặc thời gian sau khi đã có lượt làm bài.");
    if (contentChanged || recipientsChanged) {
      var requestedSkills = new HashMap<Long, String>();
      for (long contentId : request.contentIds())
        requestedSkills.putAll(repo.contentSkills("PRACTICE", contentId));
      String warning = similarAssignmentWarning(teacherId, "PRACTICE", request.contentIds(),
          request.studentIds(), requestedSkills, assignmentId);
      if (warning != null && !confirmedSimilar) throw new SimilarAssignmentException(warning);
    }

    repo.updatePracticeAssignment(teacherId, assignmentId, request.title().trim(),
        request.description(), request.availableFrom(), request.dueAt());
    if (contentChanged) repo.replacePracticeItems(assignmentId, request.contentIds());
    if (recipientsChanged) repo.replaceAssignmentStudents(assignmentId, request.studentIds());
    return assignment(teacherId, assignmentId);
  }

  @Transactional
  public Assignment closeAssignment(HttpSession session, long assignmentId) {
    long teacherId = teacher(session);
    var current = repo.assignment(teacherId, assignmentId, true);
    if (current == null) throw new AccountAccessDeniedException("Assignment is unavailable");
    if ("CLOSED".equals(current.get("status"))) return assignment(teacherId, assignmentId);
    if (!"PUBLISHED".equals(current.get("status")))
      throw new IllegalArgumentException("Bài giao không ở trạng thái có thể ngừng.");
    // Soft-close only: keep recipients, items, Attempts, and AssessmentSessions intact.
    repo.closeAssignment(teacherId, assignmentId);
    return assignment(teacherId, assignmentId);
  }

  @Transactional
  public Assignment createTeacherAssessment(HttpSession session, CreateAssessmentAssignment request) {
    return createTeacherAssessment(session, request, false);
  }

  @Transactional
  public Assignment createTeacherAssessment(HttpSession session, CreateAssessmentAssignment request,
      boolean confirmedSimilar) {
    long teacherId = teacher(session);
    long gradeId = ((Number) ownedClass(teacherId, request.classroomId(), true)
        .get("grade_id")).longValue();
    if (request.exerciseIds().size() != 5
        || new HashSet<>(request.exerciseIds()).size() != 5)
      throw new IllegalArgumentException("Bài đánh giá cần đúng 5 câu hỏi khác nhau.");
    if (repo.hasElevenQuestionSkill(request.exerciseIds()))
      throw new IllegalArgumentException("Kỹ năng Đọc số và Viết số 0–10 cần đủ 11 câu chuẩn; hãy dùng mục Giao bài đánh giá có sẵn.");
    for (long exerciseId : request.exerciseIds()) {
      if (!repo.supportedAssessmentExercise(exerciseId, gradeId))
        throw new IllegalArgumentException("Câu hỏi chưa được duyệt hoặc chưa được hỗ trợ.");
    }
    if (repo.distinctSkillCount(request.exerciseIds()) != 1)
      throw new IllegalArgumentException("5 câu hỏi của bài đánh giá phải thuộc cùng một kỹ năng.");
    if (request.dueAt() == null || !request.dueAt().isAfter(Instant.now()))
      throw new IllegalArgumentException("Hạn hoàn thành phải ở tương lai.");
    if (request.availableFrom() != null && !request.dueAt().isAfter(request.availableFrom()))
      throw new IllegalArgumentException("Hạn hoàn thành phải sau thời gian bắt đầu.");
    for (long studentId : request.studentIds()) {
      if (!repo.enrolled(request.classroomId(), studentId))
        throw new AccountAccessDeniedException("Student is not in this classroom");
    }
    var selectedSkills = new HashMap<Long, String>();
    for (long exerciseId : request.exerciseIds())
      selectedSkills.putAll(repo.contentSkills("PRACTICE", exerciseId));
    String warning = similarAssignmentWarning(teacherId, "ASSESSMENT", List.of(),
        request.studentIds(), selectedSkills);
    if (warning != null && !confirmedSimilar) throw new SimilarAssignmentException(warning);
    String code = "assessment-teacher-" + UUID.randomUUID().toString().replace("-", "");
    long assessmentId = repo.createAssessment(teacherId, request.title().trim(),
        request.description(), code, request.availableFrom(), request.dueAt());
    int order = 0;
    for (long exerciseId : request.exerciseIds())
      repo.addAssessmentExercise(assessmentId, exerciseId, ++order);
    return createAssignment(session, new CreateAssignment(request.classroomId(), request.title(),
        request.description(), "ASSESSMENT", List.of(assessmentId), request.studentIds(),
        request.availableFrom(), request.dueAt()), confirmedSimilar);
  }

  private String similarAssignmentWarning(long teacherId, CreateAssignment request) {
    var requestedSkills = new HashMap<Long, String>();
    for (long contentId : request.contentIds())
      requestedSkills.putAll(repo.contentSkills(request.kind(), contentId));
    return similarAssignmentWarning(teacherId, request.kind(), request.contentIds(),
        request.studentIds(), requestedSkills);
  }

  private String similarAssignmentWarning(long teacherId, String kind, List<Long> contentIds,
      List<Long> studentIds, Map<Long, String> requestedSkills) {
    return similarAssignmentWarning(teacherId, kind, contentIds, studentIds, requestedSkills, null);
  }

  private String similarAssignmentWarning(long teacherId, String kind, List<Long> contentIds,
      List<Long> studentIds, Map<Long, String> requestedSkills, Long excludedAssignmentId) {
    Instant recentSince = Instant.now().minus(Duration.ofDays(7));
    var priorSkills = new HashMap<Long, Map<Long, String>>();
    var warnings = new LinkedHashSet<String>();
    for (long studentId : studentIds) {
      for (var candidate : repo.similarCandidates(teacherId, studentId, kind, recentSince,
          excludedAssignmentId)) {
        long oldContentId = ((Number) candidate.get("PRACTICE".equals(kind)
            ? "exercise_id" : "assessment_id")).longValue();
        String reason = null;
        if (contentIds.contains(oldContentId)) {
          reason = "trùng nội dung";
        } else {
          var oldSkills = priorSkills.computeIfAbsent(oldContentId,
              id -> repo.contentSkills(kind, id));
          for (var skill : oldSkills.entrySet()) {
            if (requestedSkills.containsKey(skill.getKey())) {
              reason = "trùng kỹ năng " + skill.getValue();
              break;
            }
          }
        }
        if (reason != null) warnings.add(candidate.get("student_name") + " — bài #"
            + candidate.get("assignment_id") + " “" + candidate.get("assignment_title")
            + "”: " + reason);
      }
    }
    return warnings.isEmpty() ? null : "Có bài giao tương tự:\n"
        + String.join("\n", warnings) + "\nKiểm tra trước khi xác nhận Vẫn giao bài.";
  }

  @Transactional(readOnly = true)
  public List<Assignment> assignments(HttpSession session, long classId) {
    long teacherId = teacher(session);
    ownedClass(teacherId, classId, false);
    return repo.assignments(teacherId, classId).stream().map(row -> assignment(row)).toList();
  }

  @Transactional(readOnly = true)
  public List<AssignmentStudentStatus> assignmentStatus(HttpSession session, long assignmentId) {
    long teacherId = teacher(session);
    assignment(teacherId, assignmentId);
    return assignmentLearning.teacherStatus(assignmentId).stream().map(row ->
        new AssignmentStudentStatus(((Number) row.get("student_id")).longValue(),
            String.valueOf(row.get("full_name")), String.valueOf(row.get("status")),
            time(row.get("completed_at")), ((Number) row.get("attempt_count")).intValue(),
            ((Number) row.get("correct_count")).intValue())).toList();
  }

  @Transactional(readOnly = true)
  public List<StudentAssignment> studentAssignments(HttpSession session) {
    long studentId = studentAccess.student(session);
    return repo.studentAssignments(studentId).stream().map(row -> {
      long id = ((Number) row.get("id")).longValue();
      return new StudentAssignment(id, String.valueOf(row.get("title")),
          String.valueOf(row.get("assignment_type")), String.valueOf(row.get("classroom_name")),
          time(row.get("available_from")), time(row.get("due_at")),
          String.valueOf(row.get("student_status")), time(row.get("completed_at")),
          repo.publicContentIds(id), Boolean.TRUE.equals(row.get("review")));
    }).toList();
  }

  private Assignment assignment(long teacherId, long id) {
    var row = repo.assignment(teacherId, id);
    if (row == null) throw new AccountAccessDeniedException("Assignment is unavailable");
    return assignment(row);
  }

  private Assignment assignment(Map<String, Object> row) {
    long id = ((Number) row.get("id")).longValue();
    String kind = String.valueOf(row.get("assignment_type"));
    return new Assignment(id, ((Number) row.get("classroom_id")).longValue(),
        String.valueOf(row.get("title")), (String) row.get("description"), kind,
        String.valueOf(row.get("status")), time(row.get("assigned_at")),
        time(row.get("available_from")), time(row.get("due_at")),
        repo.itemIds(id, kind), repo.assignedStudentIds(id), Boolean.TRUE.equals(row.get("review")));
  }

  private Long nullableLong(Object value) {
    return value instanceof Number number ? number.longValue() : null;
  }

  private Integer nullableInt(Object value) {
    return value instanceof Number number ? number.intValue() : null;
  }

  private Instant time(Object value) {
    return value instanceof Date date ? date.toInstant() : null;
  }
}
