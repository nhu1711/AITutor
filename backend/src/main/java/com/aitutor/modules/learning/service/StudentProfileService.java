package com.aitutor.modules.learning.service;

import com.aitutor.modules.learning.repository.StudentProfileRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("database")
public class StudentProfileService {
  private static final int PAGE_SIZE = 20;
  private static final int MAX_PAGE = 500;
  private static final Pattern ALLOWED_SUBJECT = Pattern.compile("^[A-Z0-9_-]{2,30}$");
  private static final Pattern ALLOWED_TOPIC = Pattern.compile("^[A-Z0-9-]{2,40}$");
  private static final Pattern ALLOWED_SKILL =
      Pattern.compile("^(NUM-(0[1-9]|1[0-6])|OPS-0[1-9])$");

  public record Activity(
      String kind,
      long id,
      Integer gradeNumber,
      String gradeName,
      String subjectCode,
      String subjectName,
      String topicCode,
      String topicName,
      String lessonCode,
      String lessonTitle,
      String skillCode,
      String title,
      String completedAt,
      Boolean correct,
      Integer correctCount,
      Integer totalCount,
      Integer attemptCount,
      Integer correctAttemptCount) {}

  public record ClassroomTeacher(String classroomName, String teacherName) {}

  public record Account(
      String username,
      String fullName,
      String gradeName,
      String classroom,
      String teacherName,
      List<ClassroomTeacher> classrooms) {}

  public record Page<T>(List<T> items, boolean hasMore) {}

  public record PracticeAttemptItem(
      long id,
      int attemptNumber,
      String answerText,
      Boolean correct,
      int hintCount,
      String completedAt,
      JsonNode answer) {}

  public record PracticeDetail(
      String gradeName,
      String subjectName,
      String topicName,
      String lessonTitle,
      String title,
      String instruction,
      String answerText,
      Boolean correct,
      int hintCount,
      String completedAt,
      int attemptCount,
      int correctAttemptCount,
      List<PracticeAttemptItem> attempts,
      JsonNode question,
      JsonNode answer) {}

  public record AssessmentDetail(
      String gradeName,
      String subjectName,
      String topicName,
      String title,
      String lessonTitle,
      String skillName,
      String completedAt,
      Integer correctCount,
      Integer totalCount,
      String recordedMastery,
      boolean snapshotAvailable,
      List<AssessmentQuestion> questions) {}

  /**
   * One question of a completed test: what the student answered and whether it was right. {@code question} is the
   * public content the child saw while answering (so it can be drawn again) and {@code answer} is their own answer;
   * the answer key is never sent.
   */
  public record AssessmentQuestion(
      String title, String answerText, Boolean correct, JsonNode question, JsonNode answer) {}

  public record Skill(
      Integer gradeNumber,
      String gradeName,
      String subjectCode,
      String subjectName,
      String topicCode,
      String topicName,
      String lessonCode,
      String lessonTitle,
      String skillCode,
      String skillName,
      String recordedMastery,
      String lastAssessedAt,
      long practiceCount,
      boolean inProgress,
      Integer latestCorrect,
      Integer latestTotal,
      String latestCompletedAt,
      boolean snapshotAvailable,
      boolean hasSnapshotHistory) {}

  public record HistoryItem(
      String completedAt,
      Integer correctCount,
      Integer totalCount,
      String recordedMastery,
      boolean snapshotAvailable) {}

  private final StudentProfileRepository repo;
  private final ObjectMapper json;

  public StudentProfileService(StudentProfileRepository repo, ObjectMapper json) {
    this.repo = repo;
    this.json = json;
  }

  private String str(Object value) {
    return value == null ? null : String.valueOf(value);
  }

  private Integer number(Object value) {
    return value instanceof Number n ? n.intValue() : null;
  }

  private String nonBlank(String value) {
    return value == null || value.isBlank() ? "Chưa có câu trả lời" : value;
  }

  private int offset(int page) {
    if (page < 0 || page > MAX_PAGE) {
      throw new IllegalArgumentException("Trang không hợp lệ.");
    }
    return page * PAGE_SIZE;
  }

  private <T> Page<T> paginate(List<T> values) {
    int end = Math.min(values.size(), PAGE_SIZE);
    return new Page<>(values.subList(0, end), values.size() > PAGE_SIZE);
  }

  public Account account(long student) {
    var rows = repo.account(student);
    if (rows.size() != 1) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    var row = rows.get(0);
    var classroomRows = repo.accountClassrooms(student);
    List<ClassroomTeacher> classrooms = classroomRows.stream()
        .map(c -> new ClassroomTeacher(str(c.get("classroom_name")), str(c.get("teacher_name"))))
        .toList();
    String teacherName = classrooms.stream()
        .map(ClassroomTeacher::teacherName)
        .filter(name -> name != null && !name.isBlank())
        .distinct()
        .reduce((a, b) -> a + ", " + b)
        .orElse(null);
    return new Account(
        str(row.get("username")),
        str(row.get("full_name")),
        str(row.get("grade_name")),
        str(row.get("classroom")),
        teacherName,
        classrooms);
  }

  public Page<Activity> history(long student, String type, int page) {
    return history(student, type, null, null, null, null, page);
  }

  public Page<Activity> history(long student, String type, String skill, int page) {
    return history(student, type, null, null, null, skill, page);
  }

  public Page<Activity> history(
      long student,
      String type,
      Integer gradeNumber,
      String topicCode,
      String skillCode,
      int page) {
    return history(student, type, gradeNumber, null, topicCode, skillCode, page);
  }

  public Page<Activity> history(
      long student,
      String type,
      Integer gradeNumber,
      String subjectCode,
      String topicCode,
      String skillCode,
      int page) {
    if (!List.of("ALL", "PRACTICE", "ASSESSMENT").contains(type)) {
      throw new IllegalArgumentException("Loại hoạt động không hợp lệ.");
    }
    if (gradeNumber != null && (gradeNumber < 1 || gradeNumber > 12)) {
      throw new IllegalArgumentException("Khối lớp không hợp lệ.");
    }
    String normalizedSubject = subjectCode == null ? "" : subjectCode.trim();
    if (!normalizedSubject.isEmpty() && !ALLOWED_SUBJECT.matcher(normalizedSubject).matches()) {
      throw new IllegalArgumentException("Môn học không hợp lệ.");
    }
    String normalizedTopic = topicCode == null ? "" : topicCode.trim();
    if (!normalizedTopic.isEmpty() && !ALLOWED_TOPIC.matcher(normalizedTopic).matches()) {
      throw new IllegalArgumentException("Chủ đề không hợp lệ.");
    }
    String normalizedSkill = skillCode == null ? "" : skillCode.trim();
    if (!normalizedSkill.isEmpty() && !ALLOWED_SKILL.matcher(normalizedSkill).matches()) {
      throw new IllegalArgumentException("Kỹ năng không hợp lệ.");
    }
    var rows =
        repo.history(
            student,
            type,
            gradeNumber,
            normalizedSubject,
            normalizedTopic,
            normalizedSkill,
            PAGE_SIZE + 1,
            offset(page));
    var items =
        rows.stream()
            .map(
                row ->
                    new Activity(
                        str(row.get("kind")),
                        ((Number) row.get("id")).longValue(),
                        number(row.get("grade_number")),
                        str(row.get("grade_name")),
                        str(row.get("subject_code")),
                        str(row.get("subject_name")),
                        str(row.get("topic_code")),
                        str(row.get("topic_name")),
                        str(row.get("lesson_code")),
                        str(row.get("lesson_title")),
                        str(row.get("skill_code")),
                        str(row.get("title")),
                        str(row.get("completed_at")),
                        (Boolean) row.get("is_correct"),
                        number(row.get("correct_count")),
                        number(row.get("total_count")),
                        number(row.get("attempt_count")),
                        number(row.get("correct_attempt_count"))))
            .toList();
    return paginate(items);
  }

  public PracticeDetail practice(long student, long id) {
    var rows = repo.practice(student, id);
    if (rows.size() != 1) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    var row = rows.get(0);
    String answerText = parseAnswer(row.get("answer"), row.get("question"));
    Integer hintCount = number(row.get("hint_count"));
    Boolean latestCorrect = (Boolean) row.get("is_correct");

    int attemptCount = 1;
    int correctAttemptCount = Boolean.TRUE.equals(latestCorrect) ? 1 : 0;
    var historyItems = new ArrayList<PracticeAttemptItem>();
    Object exerciseIdObj = row.get("exercise_id");
    if (exerciseIdObj instanceof Number exerciseNum) {
      Long lessonId =
          row.get("lesson_id") instanceof Number lessonNum ? lessonNum.longValue() : null;
      var attemptRows =
          repo.practiceAttemptsForExercise(student, exerciseNum.longValue(), lessonId, PAGE_SIZE);
      if (!attemptRows.isEmpty()) {
        Integer totalFromQuery = number(attemptRows.get(0).get("total_attempts"));
        Integer correctFromQuery = number(attemptRows.get(0).get("correct_attempts"));
        attemptCount = totalFromQuery == null ? attemptRows.size() : totalFromQuery;
        correctAttemptCount = correctFromQuery == null ? correctAttemptCount : correctFromQuery;
        int fallbackNumber = attemptCount;
        for (var attemptRow : attemptRows) {
          Integer attemptNumber = number(attemptRow.get("attempt_number"));
          Integer attemptHints = number(attemptRow.get("hint_count"));
          long attemptId =
              attemptRow.get("id") instanceof Number num ? num.longValue() : id;
          historyItems.add(
              new PracticeAttemptItem(
                  attemptId,
                  attemptNumber == null ? Math.max(1, fallbackNumber) : attemptNumber,
                  parseAnswer(attemptRow.get("answer"), attemptRow.get("question")),
                  (Boolean) attemptRow.get("is_correct"),
                  attemptHints == null ? 0 : attemptHints,
                  str(attemptRow.get("submitted_at")),
                  tree(attemptRow.get("answer"))));
          fallbackNumber--;
        }
      }
    }

    return new PracticeDetail(
        str(row.get("grade_name")),
        str(row.get("subject_name")),
        str(row.get("topic_name")),
        str(row.get("lesson_title")),
        str(row.get("title")),
        str(row.get("instruction")),
        answerText,
        latestCorrect,
        hintCount == null ? 0 : hintCount,
        str(row.get("submitted_at")),
        attemptCount,
        correctAttemptCount,
        List.copyOf(historyItems),
        tree(row.get("question")),
        tree(row.get("answer")));
  }

  private JsonNode tree(Object raw) {
    if (raw == null) {
      return null;
    }
    try {
      return json.readTree(str(raw));
    } catch (Exception e) {
      return null;
    }
  }

  private String parseAnswer(Object answerRaw, Object questionRaw) {
    if (answerRaw == null) {
      return "Chưa có câu trả lời";
    }
    try {
      return describeAnswer(
          json.readTree(str(answerRaw)), json.readTree(str(questionRaw)));
    } catch (Exception e) {
      throw new IllegalStateException("Dữ liệu bài làm không khả dụng.");
    }
  }

  private String describeAnswer(JsonNode answer, JsonNode question) {
    String type = answer.path("type").asText();
    if (List.of("MULTIPLE_CHOICE", "TAP_TO_COUNT").contains(type)) {
      String id = answer.path("optionId").asText();
      for (JsonNode option : question.path("options")) {
        if (id.equals(option.path("id").asText())) {
          return option.path("label").asText();
        }
      }
      return "Đã chọn một đáp án";
    }
    if ("OPS_ACTIVITY".equals(type)) {
      String mode = question.path("operations").path("mode").asText();
      if ("CHOICE".equals(mode) && answer.path("value").canConvertToInt()) {
        int index = answer.path("value").asInt();
        if (index >= 0 && index < question.path("options").size()) {
          return question.path("options").get(index).path("label").asText();
        }
      }
      String result =
          answer.path("value").isNumber()
              ? "Kết quả: " + answer.path("value").asText()
              : "Đã hoàn thành thao tác";
      if (List.of("ADD_OBJECTS", "REMOVE_OBJECTS", "GROUP_SPLIT").contains(mode)) {
        result += "; đã chuyển " + answer.path("selectedIds").size() + " đồ vật";
      }
      if ("TEN_FRAME".equals(mode)) {
        int first = 0;
        int second = 0;
        for (JsonNode cell : answer.path("cells")) {
          if ("A".equals(cell.asText())) {
            first++;
          }
          if ("B".equals(cell.asText())) {
            second++;
          }
        }
        result += "; nhóm đầu " + first + ", nhóm thêm " + second;
      }
      if ("NUMBER_LINE".equals(mode)) {
        result +=
            "; nhảy "
                + answer.path("jumps").asText()
                + " bước đến "
                + answer.path("position").asText();
      }
      return result;
    }
    if ("SPEAK_NUMBER".equals(type)) {
      return nonBlank(answer.path("transcript").asText(""));
    }
    if ("WRITE_NUMBER".equals(type)) {
      return nonBlank(answer.path("recognizedValue").asText(""));
    }
    if ("FILL_BLANK".equals(type)) {
      return nonBlank(answer.path("value").asText(""));
    }
    if ("PLACE_VALUE".equals(type)) {
      return answer.path("tens").asText()
          + " chục và "
          + answer.path("units").asText()
          + " đơn vị";
    }
    if ("ORDERING".equals(type)) {
      var numbers = new ArrayList<String>();
      answer.path("numbers").forEach(n -> numbers.add(n.asText()));
      return String.join(", ", numbers);
    }
    if ("MATCHING".equals(type)) {
      var pairs = new ArrayList<String>();
      for (JsonNode pair : answer.path("pairs")) {
        String left = cardLabel(question.path("matchingLeftCards"), pair.path("leftId").asText());
        String right =
            cardLabel(question.path("matchingRightCards"), pair.path("rightId").asText());
        if (left != null && right != null) {
          pairs.add(left + " ↔ " + right);
        }
      }
      return pairs.isEmpty()
          ? "Đã nối " + answer.path("pairs").size() + " cặp thẻ"
          : String.join("; ", pairs);
    }
    if ("SORTING".equals(type)) {
      var assignments = new ArrayList<String>();
      answer
          .path("categoryByObjectId")
          .fields()
          .forEachRemaining(
              entry -> {
                String object = cardLabel(question.path("objects"), entry.getKey());
                String category =
                    cardLabel(question.path("sortingCategories"), entry.getValue().asText());
                if (object != null && category != null) {
                  assignments.add(object + ": " + category);
                }
              });
      return assignments.isEmpty()
          ? "Đã phân loại " + answer.path("categoryByObjectId").size() + " thẻ"
          : String.join("; ", assignments);
    }
    if ("DRAG_DROP".equals(type)) {
      return "Đã chuyển " + answer.path("itemIds").size() + " đồ vật";
    }
    return "Đã hoàn thành bài tập";
  }

  private String cardLabel(JsonNode cards, String id) {
    for (JsonNode card : cards) {
      if (id.equals(card.path("id").asText())) {
        String label = card.path("label").asText();
        return label.isBlank() ? card.path("symbol").asText() : label;
      }
    }
    return null;
  }

  public AssessmentDetail assessment(long student, long id) {
    var rows = repo.assessment(student, id);
    if (rows.size() != 1) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    var row = rows.get(0);
    boolean snapshot = row.get("snapshot_id") != null;
    return new AssessmentDetail(
        str(row.get("grade_name")),
        str(row.get("subject_name")),
        str(row.get("topic_name")),
        str(row.get("title")),
        str(row.get("lesson_title")),
        str(row.get("skill_name")),
        str(row.get("completed_at")),
        number(row.get(snapshot ? "snapshot_correct" : "correct_count")),
        number(row.get(snapshot ? "valid_count" : "total_count")),
        snapshot ? str(row.get("mastery_level")) : null,
        snapshot,
        repo.assessmentQuestions(student, id).stream()
            .map(
                question ->
                    new AssessmentQuestion(
                        str(question.get("title")),
                        parseAnswer(question.get("answer"), question.get("question")),
                        (Boolean) question.get("is_correct"),
                        tree(question.get("question")),
                        tree(question.get("answer"))))
            .toList());
  }

  public List<Skill> skills(long student) {
    return repo.skills(student).stream()
        .map(
            row ->
                new Skill(
                    number(row.get("grade_number")),
                    str(row.get("grade_name")),
                    str(row.get("subject_code")),
                    str(row.get("subject_name")),
                    str(row.get("topic_code")),
                    str(row.get("topic_name")),
                    str(row.get("lesson_code")),
                    str(row.get("lesson_title")),
                    str(row.get("skill_code")),
                    str(row.get("skill_name")),
                    str(row.get("mastery_level")),
                    str(row.get("last_assessed_at")),
                    ((Number) row.get("practice_count")).longValue(),
                    Boolean.TRUE.equals(row.get("in_progress")),
                    number(row.get("latest_correct")),
                    number(row.get("latest_total")),
                    str(row.get("latest_completed_at")),
                    row.get("snapshot_id") != null,
                    Boolean.TRUE.equals(row.get("has_snapshot_history"))))
        .toList();
  }

  public Page<HistoryItem> skillHistory(long student, String skill, int page) {
    if (skill == null || skills(student).stream().noneMatch(s -> s.skillCode().equals(skill))) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    var rows = repo.skillHistory(student, skill, PAGE_SIZE + 1, offset(page));
    var items =
        rows.stream()
            .map(
                row -> {
                  boolean snapshot = row.get("snapshot_id") != null;
                  return new HistoryItem(
                      str(row.get("completed_at")),
                      number(row.get(snapshot ? "snapshot_correct" : "correct_count")),
                      number(row.get(snapshot ? "valid_count" : "total_count")),
                      snapshot ? str(row.get("mastery_level")) : null,
                      snapshot);
                })
            .toList();
    return paginate(items);
  }
}
