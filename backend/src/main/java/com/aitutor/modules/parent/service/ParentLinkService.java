package com.aitutor.modules.parent.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.parent.dto.ParentDtos.Activity;
import com.aitutor.modules.parent.dto.ParentDtos.Assignment;
import com.aitutor.modules.parent.dto.ParentDtos.AssignmentDetail;
import com.aitutor.modules.parent.dto.ParentDtos.Child;
import com.aitutor.modules.parent.dto.ParentDtos.LinkCode;
import com.aitutor.modules.parent.dto.ParentDtos.Progress;
import com.aitutor.modules.parent.dto.ParentDtos.Report;
import com.aitutor.modules.parent.dto.ParentDtos.SkillProgress;
import com.aitutor.modules.parent.dto.ParentDtos.MasteryPoint;
import com.aitutor.modules.parent.dto.ParentDtos.SkillHistory;
import com.aitutor.modules.parent.repository.ParentRepository;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("database")
public class ParentLinkService {
  private final ParentRepository repo;
  private final SecureRandom random = new SecureRandom();

  public ParentLinkService(ParentRepository repo) { this.repo = repo; }

  @Transactional
  public LinkCode issueCode(HttpSession session) {
    long studentId = userId(session);
    if (!repo.activeStudent(studentId)) throw new AccountAccessDeniedException("Student account unavailable");
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    Instant expiry = Instant.now().plusSeconds(15 * 60L);
    repo.createLinkCode(studentId, hash(code), expiry);
    return new LinkCode(code, expiry.toString());
  }

  @Transactional
  public Child redeemCode(HttpSession session, String rawCode) {
    long parentId = userId(session);
    if (!repo.activeParent(parentId)) throw new AccountAccessDeniedException("Parent account unavailable");
    if (rawCode == null || !rawCode.trim().matches("[A-Za-z0-9_-]{43}"))
      throw new IllegalArgumentException("Mã liên kết không hợp lệ hoặc đã hết hạn.");
    Map<String, Object> child = repo.redeemLinkCode(parentId, hash(rawCode.trim()));
    if (child == null) throw new IllegalArgumentException("Mã liên kết không hợp lệ hoặc đã hết hạn.");
    return child(child);
  }

  @Transactional(readOnly = true)
  public List<Child> children(HttpSession session) {
    long parentId = requireParent(session);
    return repo.children(parentId).stream().map(this::child).toList();
  }

  @Transactional
  public void unlink(HttpSession session, long studentId) {
    long parentId = requireParent(session);
    if (!repo.unlink(parentId, studentId)) throw new AccountAccessDeniedException("Linked child unavailable");
  }

  @Transactional(readOnly = true)
  public Progress progress(HttpSession session, long studentId, LocalDate from, LocalDate to) {
    return progress(session, studentId, from, to, null);
  }

  @Transactional(readOnly = true)
  public Progress progress(HttpSession session, long studentId, LocalDate from, LocalDate to, String timeZone) {
    authorizeChild(session, studentId);
    DateRange range = range(from, to, zone(timeZone));
    Map<String, Object> child = repo.child(studentId);
    if (child == null) throw new AccountAccessDeniedException("Linked child unavailable");
    var skills = skills(studentId, range);
    var activities = activities(studentId, range);
    var assignments = repo.assignments(studentId, range.start(), range.end()).stream().map(this::assignment).toList();
    return new Progress(studentId, text(child.get("full_name")), text(child.get("grade_name")),
        range.from().toString(), range.to().toString(), skills, activities, assignments);
  }

  @Transactional(readOnly = true)
  public List<Activity> activities(HttpSession session, long studentId, LocalDate from, LocalDate to) {
    return activities(session, studentId, from, to, null);
  }

  @Transactional(readOnly = true)
  public List<Activity> activities(HttpSession session, long studentId, LocalDate from, LocalDate to, String timeZone) {
    DateRange range = range(from, to, zone(timeZone));
    authorizeChild(session, studentId);
    return activities(studentId, range);
  }

  @Transactional(readOnly = true)
  public List<Assignment> assignments(HttpSession session, long studentId) {
    authorizeChild(session, studentId);
    return repo.visibleAssignments(studentId).stream().map(this::assignment).toList();
  }

  private Assignment assignment(Map<String, Object> row) {
    return new Assignment(longNumber(row.get("assignment_id")), text(row.get("title")),
        text(row.get("assignment_type")), text(row.get("status")), instant(row.get("assigned_at")),
        instant(row.get("available_from")), instant(row.get("due_at")), number(row.get("content_count")),
        Boolean.TRUE.equals(row.get("review")), row.get("topic_name") == null ? null : text(row.get("topic_name")),
        row.get("topic_order") == null ? null : number(row.get("topic_order")),
        row.get("lesson_title") == null ? null : text(row.get("lesson_title")));
  }

  @Transactional(readOnly = true)
  public AssignmentDetail assignmentDetail(HttpSession session, long studentId, long assignmentId) {
    authorizeChild(session, studentId);
    var row = repo.assignmentDetail(studentId, assignmentId);
    if (row == null) throw new AccountAccessDeniedException("Assigned activity unavailable");
    return new AssignmentDetail(assignmentId, text(row.get("title")),
        text(row.get("assignment_type")), text(row.get("status")), instant(row.get("assigned_at")),
        instant(row.get("available_from")), instant(row.get("due_at")),
        instant(row.get("completed_at")), repo.assignmentContentTitles(assignmentId),
        number(row.get("practice_attempts")), number(row.get("practice_correct")),
        nullableNumber(row.get("assessment_correct")), nullableNumber(row.get("assessment_total")),
        Boolean.TRUE.equals(row.get("review")), row.get("topic_name") == null ? null : text(row.get("topic_name")),
        row.get("lesson_title") == null ? null : text(row.get("lesson_title")));
  }

  @Transactional(readOnly = true)
  public Report report(HttpSession session, long studentId, LocalDate from, LocalDate to) {
    return report(session, studentId, from, to, null);
  }

  @Transactional(readOnly = true)
  public Report report(HttpSession session, long studentId, LocalDate from, LocalDate to, String timeZone) {
    authorizeChild(session, studentId);
    DateRange range = range(from, to, zone(timeZone));
    List<SkillProgress> skills = skills(studentId, range);
    List<Activity> activities = activities(studentId, range);
    int practiceAttempts = 0, practiceCorrect = 0, hints = 0;
    int assessments = 0, assessmentCorrect = 0, assessmentTotal = 0;
    for (Activity activity : activities) {
      if ("PRACTICE".equals(activity.kind())) {
        practiceAttempts++;
        if (Boolean.TRUE.equals(activity.correct())) practiceCorrect++;
        hints += activity.hintCount();
      } else {
        assessments++;
        assessmentCorrect += activity.correctCount() == null ? 0 : activity.correctCount();
        assessmentTotal += activity.totalCount() == null ? 0 : activity.totalCount();
      }
    }
    // Work scheduled to open later is not owed yet, so it is left out of assigned/completed work
    // (it still shows in the assignment list).
    Instant now = Instant.now();
    List<Map<String, Object>> assigned = repo.assignments(studentId, range.start(), range.end()).stream()
        .filter(row -> !(row.get("available_from") instanceof java.util.Date start) || !start.toInstant().isAfter(now))
        .toList();
    int completed = (int) assigned.stream().filter(row -> "COMPLETED".equals(row.get("status"))).count();
    long studyTimeMs = activities.stream().map(Activity::elapsedMs).filter(java.util.Objects::nonNull)
        .mapToLong(value -> Math.max(0L, value)).sum();
    return new Report(studentId, range.from().toString(), range.to().toString(), practiceAttempts,
        practiceCorrect, percent(practiceCorrect, practiceAttempts), hints, assessments,
        assessmentCorrect, assessmentTotal, percent(assessmentCorrect, assessmentTotal),
        assigned.size(), completed, studyTimeMs, skills,
        activities.stream().mapToInt(Activity::aiSupportCount).sum());
  }

  @Transactional(readOnly = true)
  public SkillHistory skillHistory(HttpSession session, long studentId, String skillCode,
      LocalDate from, LocalDate to, String timeZone) {
    authorizeChild(session, studentId);
    DateRange range = range(from, to, zone(timeZone));
    if (skillCode == null || skillCode.isBlank() || skillCode.length() > 40)
      throw new IllegalArgumentException("Không tìm thấy kỹ năng của học sinh.");
    var skill = repo.childSkill(studentId, skillCode.trim());
    if (skill == null) throw new IllegalArgumentException("Không tìm thấy kỹ năng của học sinh.");
    long skillId = longNumber(skill.get("skill_id"));
    var practice = repo.skillPracticeActivities(studentId, skillId, range.start(), range.end()).stream()
        .map(row -> new Activity("PRACTICE", longNumber(row.get("activity_id")), text(row.get("title")),
            text(row.get("skill_codes")), row.get("is_correct") == null ? null
                : Boolean.valueOf(row.get("is_correct").toString()), null, null,
            number(row.get("hint_count")), instant(row.get("submitted_at")), longNumber(row.get("elapsed_ms")),
            number(row.get("ai_support_count")))).toList();
    var assessments = repo.skillAssessments(studentId, skillId, range.start(), range.end()).stream()
        .map(row -> new Activity("ASSESSMENT", longNumber(row.get("activity_id")), text(row.get("title")),
            text(row.get("skill_codes")), null, nullableNumber(row.get("correct_count")),
            nullableNumber(row.get("total_count")), 0, instant(row.get("completed_at")),
            longNumber(row.get("elapsed_ms")), 0)).toList();
    var history = repo.masterySnapshots(studentId, skillId, range.start(), range.end()).stream()
        .map(row -> new MasteryPoint(longNumber(row.get("session_id")), instant(row.get("completed_at")),
            text(row.get("mastery_level")), number(row.get("correct_count")),
            number(row.get("question_count")), decimal(row.get("normalized_score")))).toList();
    return new SkillHistory(studentId, text(skill.get("skill_code")), text(skill.get("skill_name")),
        text(skill.get("mastery_level")), decimal(skill.get("mastery_score")), range.from().toString(),
        range.to().toString(), practice, assessments, history);
  }

  private long authorizeChild(HttpSession session, long studentId) {
    long parentId = requireParent(session);
    if (!repo.linked(parentId, studentId) || repo.child(studentId) == null)
      throw new AccountAccessDeniedException("Linked child unavailable");
    return parentId;
  }

  private long requireParent(HttpSession session) {
    long id = userId(session);
    if (!repo.activeParent(id)) throw new AccountAccessDeniedException("Parent account unavailable");
    return id;
  }

  private long userId(HttpSession session) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    return number.longValue();
  }

  private List<SkillProgress> skills(long studentId, DateRange range) {
    // Rows are ordered PRIMARY first, so the first lesson found for a skill is its main lesson.
    var lessons = new HashMap<String, Map<String, Object>>();
    for (var lesson : repo.skillLessons()) lessons.putIfAbsent(text(lesson.get("skill_code")), lesson);
    // How a lesson stands is what the child has done up to the end of the range, not only inside it: a lesson mastered
    // last month must not read "no work yet" just because the parent looks at the last 7 days.
    return repo.skills(studentId, Instant.EPOCH, range.end()).stream().map(row -> {
      Map<String, Object> lesson = lessons.getOrDefault(text(row.get("skill_code")), Map.of());
      return new SkillProgress(
        text(row.get("skill_code")), text(row.get("skill_name")), text(row.get("mastery_level")),
        decimal(row.get("mastery_score")), number(row.get("practice_attempts")),
        number(row.get("practice_correct")), number(row.get("hint_uses")),
        number(row.get("completed_assessments")), nullableNumber(row.get("latest_correct")),
        nullableNumber(row.get("latest_total")), instant(row.get("latest_at")),
        number(row.get("ai_support_uses")),
        lesson.get("topic_name") == null ? null : text(lesson.get("topic_name")),
        lesson.get("topic_order") == null ? null : number(lesson.get("topic_order")),
        lesson.get("lesson_title") == null ? null : text(lesson.get("lesson_title")),
        lesson.get("lesson_order") == null ? null : number(lesson.get("lesson_order")));
    }).toList();
  }

  private List<Activity> activities(long studentId, DateRange range) {
    var items = new ArrayList<Activity>();
    for (var row : repo.practiceActivities(studentId, range.start(), range.end())) {
      items.add(new Activity("PRACTICE", longNumber(row.get("activity_id")), text(row.get("title")),
          text(row.get("skill_codes")), row.get("is_correct") == null ? null : Boolean.valueOf(row.get("is_correct").toString()),
          null, null, number(row.get("hint_count")), instant(row.get("submitted_at")), longNumber(row.get("elapsed_ms")),
          number(row.get("ai_support_count"))));
    }
    for (var row : repo.assessments(studentId, range.start(), range.end())) {
      items.add(new Activity("ASSESSMENT", longNumber(row.get("activity_id")), text(row.get("title")),
          text(row.get("skill_codes")), null, nullableNumber(row.get("correct_count")),
          nullableNumber(row.get("total_count")), 0, instant(row.get("completed_at")), longNumber(row.get("elapsed_ms")), 0));
    }
    items.sort(Comparator.comparing(Activity::occurredAt, Comparator.nullsLast(Comparator.reverseOrder())));
    return List.copyOf(items);
  }

  private Child child(Map<String, Object> row) {
    return new Child(longNumber(row.get("student_id")), text(row.get("full_name")),
        text(row.get("grade_name")), instant(row.get("linked_at")));
  }

  private ZoneId zone(String timeZone) {
    if (timeZone == null || timeZone.isBlank()) return ZoneOffset.UTC;
    if (timeZone.length() > 64) throw new IllegalArgumentException("Múi giờ không hợp lệ.");
    try {
      return ZoneId.of(timeZone);
    } catch (DateTimeException error) {
      throw new IllegalArgumentException("Múi giờ không hợp lệ.");
    }
  }

  private DateRange range(LocalDate from, LocalDate to, ZoneId zone) {
    LocalDate end = to == null ? LocalDate.now(zone) : to;
    LocalDate start = from == null ? end.minusDays(30) : from;
    if (start.isAfter(end) || start.isBefore(end.minusDays(365)))
      throw new IllegalArgumentException("Khoảng thời gian phải nằm trong 365 ngày và ngày bắt đầu không sau ngày kết thúc.");
    return new DateRange(start, end, start.atStartOfDay(zone).toInstant(),
        end.plusDays(1).atStartOfDay(zone).toInstant());
  }

  private Integer percent(int correct, int total) { return total == 0 ? null : Math.round(100f * correct / total); }
  private String hash(String code) {
    try {
      byte[] bytes = MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8));
      var result = new StringBuilder(64);
      for (byte value : bytes) result.append(String.format("%02x", value));
      return result.toString();
    } catch (Exception error) { throw new IllegalStateException("Link code hashing unavailable", error); }
  }
  private int number(Object value) { return value == null ? 0 : ((Number) value).intValue(); }
  private long longNumber(Object value) { return value == null ? 0L : ((Number) value).longValue(); }
  private Integer nullableNumber(Object value) { return value == null ? null : ((Number) value).intValue(); }
  private double decimal(Object value) { return value == null ? 0d : ((Number) value).doubleValue(); }
  private String text(Object value) { return value == null ? "" : value.toString(); }
  private String instant(Object value) {
    if (value instanceof java.util.Date date) return date.toInstant().toString();
    if (value instanceof java.time.OffsetDateTime date) return date.toInstant().toString();
    return value == null ? null : value.toString();
  }
  private record DateRange(LocalDate from, LocalDate to, Instant start, Instant end) {}
}
