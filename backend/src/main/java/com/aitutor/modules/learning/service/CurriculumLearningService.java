package com.aitutor.modules.learning.service;

import com.aitutor.modules.auth.exception.AccountAccessDeniedException;
import com.aitutor.modules.auth.exception.AuthenticationRequiredException;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.repository.LearningRepository.Sql;
import jakarta.servlet.http.HttpSession;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.context.annotation.Profile;

@Service
@Profile("database")
public class CurriculumLearningService {
  // Public IDs remain stable until a database-backed identifier mapping is designed.
  static final String NUM01_LESSON_ID = "lesson-num-count";
  static final String NUM01_LESSON_CODE = "L-NUM-COUNT";
  static final String NUM01_SKILL_CODE = "NUM-01";
  static final String NUM02_LESSON_ID = "lesson-num-read";
  static final String NUM02_LESSON_CODE = "LESSON-NUM-READ";
  static final String NUM02_SKILL_CODE = "NUM-02";
  static final String NUM03_LESSON_ID = "lesson-num-write";
  static final String NUM03_LESSON_CODE = "LESSON-NUM-WRITE";
  static final String NUM03_SKILL_CODE = "NUM-03";
  private static final String NUM10_TOPIC_CODE = "TOP-NUM10";
  private static final String NUM01_MATERIAL_CODE = "MAT-NUM-COUNT";
  record AddedSkill(String publicLesson, String lessonCode, String skillCode, String topicId, String outcomeCode) {
    String publicSkill() { return "skill-" + skillCode.toLowerCase(java.util.Locale.ROOT); }
    String materialCode() { return "MAT-" + lessonCode; }
    String assessmentId() { return "assessment-" + publicSkill(); }
  }
  static final List<AddedSkill> ADDED_SKILLS = List.of(
      new AddedSkill("lesson-num-order", "L-NUM-ORDER", "NUM-04", "topic-num10", "M1-N01"),
      new AddedSkill("lesson-num-05", "L-NUM-05", "NUM-05", "topic-num20", "M1-N01"),
      new AddedSkill("lesson-num-06", "L-NUM-06", "NUM-06", "topic-num20", "M1-N01"),
      new AddedSkill("lesson-num-07", "L-NUM-07", "NUM-07", "topic-num20", "M1-N01"),
      new AddedSkill("lesson-num-08", "L-NUM-08", "NUM-08", "topic-tens-units", "M1-N02"),
      new AddedSkill("lesson-num-09", "L-NUM-09", "NUM-09", "topic-tens-units", "M1-N02"),
      new AddedSkill("lesson-num-10", "L-NUM-10", "NUM-10", "topic-tens-units", "M1-N02"),
      new AddedSkill("lesson-num-11", "L-NUM-11", "NUM-11", "topic-num100", "M1-N01"),
      new AddedSkill("lesson-num-12", "L-NUM-12", "NUM-12", "topic-num100", "M1-N01"),
      new AddedSkill("lesson-num-13", "L-NUM-13", "NUM-13", "topic-num100", "M1-N01"),
      new AddedSkill("lesson-num-14", "L-NUM-14", "NUM-14", "topic-num10", "M1-N03"),
      new AddedSkill("lesson-num-15", "L-NUM-15", "NUM-15", "topic-num100", "M1-N03"),
      new AddedSkill("lesson-num-16", "L-NUM-16", "NUM-16", "topic-num100", "M1-N03"),
      new AddedSkill("lesson-ops-01", "L-OPS-01", "OPS-01", "topic-operations10", "M1-N04"),
      new AddedSkill("lesson-ops-02", "L-OPS-02", "OPS-02", "topic-operations10", "M1-N04"),
      new AddedSkill("lesson-ops-03", "L-OPS-03", "OPS-03", "topic-operations10", "M1-N04"),
      new AddedSkill("lesson-ops-04", "L-OPS-04", "OPS-04", "topic-operations10", "M1-N04"),
      new AddedSkill("lesson-ops-05", "L-OPS-05", "OPS-05", "topic-operations10", "M1-N05"),
      new AddedSkill("lesson-ops-06", "L-OPS-06", "OPS-06", "topic-operations10", "M1-N05"),
      new AddedSkill("lesson-ops-07", "L-OPS-07", "OPS-07", "topic-operations10", "M1-N07"),
      new AddedSkill("lesson-ops-08", "L-OPS-08", "OPS-08", "topic-operations10", "M1-N07"),
      new AddedSkill("lesson-ops-09", "L-OPS-09", "OPS-09", "topic-operations10", "M1-N05"));
  static AddedSkill addedSkill(String lesson) {
    return ADDED_SKILLS.stream().filter(s -> s.publicLesson().equals(lesson)).findFirst().orElse(null);
  }

  public String publicLessonIdForCode(String lessonCode) {
    if (lessonCode == null) return null;
    if (NUM01_LESSON_CODE.equals(lessonCode)) return NUM01_LESSON_ID;
    if (NUM02_LESSON_CODE.equals(lessonCode)) return NUM02_LESSON_ID;
    if (NUM03_LESSON_CODE.equals(lessonCode)) return NUM03_LESSON_ID;
    return ADDED_SKILLS.stream()
        .filter(skill -> skill.lessonCode().equals(lessonCode))
        .map(AddedSkill::publicLesson)
        .findFirst()
        .orElse(null);
  }
  private final LearningRepository repo;

  public CurriculumLearningService(LearningRepository repo) {
    this.repo = repo;
  }

  public long student(HttpSession session) {
    Object id = session.getAttribute("userId");
    if (!(id instanceof Number number)) throw new AuthenticationRequiredException();
    var users = repo.rows(Sql.STUDENT_ACCESS, number.longValue());
    if (users.isEmpty()) throw new AuthenticationRequiredException();
    if (!"STUDENT".equals(users.get(0).get("role")) || !"ACTIVE".equals(users.get(0).get("status")))
      throw new AccountAccessDeniedException("Student access required");
    return number.longValue();
  }

  public List<Map<String, Object>> grades() {
    return repo.rows(Sql.GRADE_ONE).stream()
        .map(row -> Map.<String, Object>of("id", "grade-1", "code", "1", "name", "Lớp 1",
            "description", "Khởi đầu hành trình làm quen với những con số.")).toList();
  }

  public List<Map<String, Object>> subjects(String gradeId) {
    if (!"grade-1".equals(gradeId)) return List.of();
    return repo.rows(Sql.SUBJECT_MATH)
        .stream().map(row -> Map.<String, Object>of("id", "subject-math-1", "gradeId", gradeId,
            "code", "MATH", "name", row.get("name"), "description", Objects.toString(row.get("description"), ""), "available", true)).toList();
  }

  public List<Map<String, Object>> topics(String subjectId) {
    if (!"subject-math-1".equals(subjectId)) return List.of();
    var topics = new ArrayList<Map<String, Object>>();
    for (var topic : List.of(Map.entry("topic-num10", NUM10_TOPIC_CODE), Map.entry("topic-num20", "TOP-NUM20"), Map.entry("topic-tens-units", "TOP-TENS-UNITS"), Map.entry("topic-num100", "TOP-NUM100"), Map.entry("topic-operations10", "TOP-OPS10"))) {
      for (var row : repo.rows(Sql.TOPIC_BY_CODE, topic.getValue())) topics.add(Map.of("id", topic.getKey(), "subjectId", subjectId,
          "code", topic.getValue(), "name", row.get("name"), "description", Objects.toString(row.get("description"), "")));
    }
    return topics;
  }

  public List<Map<String, Object>> outline(String subjectId) {
    var result = new ArrayList<Map<String, Object>>();
    for (var topic : topics(subjectId)) {
      var entry = new java.util.LinkedHashMap<>(topic);
      entry.put("lessons", lessons(String.valueOf(topic.get("id"))));
      result.add(entry);
    }
    return result;
  }

  public List<Map<String, Object>> practiceCatalog(long studentId, String subjectId) {
    var statsByCode = new LinkedHashMap<String, Map<String, Object>>();
    for (var row : repo.rows(Sql.PRACTICE_CATALOG_STATS, studentId, studentId)) {
      statsByCode.put(String.valueOf(row.get("lesson_code")), row);
    }
    var items = new ArrayList<Map<String, Object>>();
    for (var topic : outline(subjectId)) {
      String topicId = String.valueOf(topic.get("id"));
      String topicName = String.valueOf(topic.get("name"));
      if (!(topic.get("lessons") instanceof List<?> topicLessons)) continue;
      for (Object obj : topicLessons) {
        if (!(obj instanceof Map<?, ?> lesson)) continue;
        String lessonCode = String.valueOf(lesson.get("code"));
        var stats = statsByCode.get(lessonCode);
        int exerciseCount = stats != null && stats.get("exercise_count") instanceof Number n ? n.intValue() : 0;
        if (exerciseCount <= 0) continue;
        int completedCount = stats.get("completed_count") instanceof Number n ? n.intValue() : 0;
        int cappedCompleted = Math.min(completedCount, exerciseCount);
        String masteryLevel = Objects.toString(stats.get("mastery_level"), "NOT_STARTED");
        String status = cappedCompleted >= exerciseCount
            ? "COMPLETED"
            : cappedCompleted > 0 ? "IN_PROGRESS" : "NOT_STARTED";

        String skillCode = "";
        String skillName = "";
        if (lesson.get("skills") instanceof List<?> skills && !skills.isEmpty()
            && skills.get(0) instanceof Map<?, ?> firstSkillEntry
            && firstSkillEntry.get("skill") instanceof Map<?, ?> skillObj) {
          skillCode = Objects.toString(skillObj.get("code"), "");
          skillName = Objects.toString(skillObj.get("name"), "");
        }

        var item = new LinkedHashMap<String, Object>();
        item.put("lessonId", String.valueOf(lesson.get("id")));
        item.put("lessonCode", lessonCode);
        item.put("lessonTitle", String.valueOf(lesson.get("title")));
        item.put("topicId", topicId);
        item.put("topicName", topicName);
        item.put("skillCode", skillCode);
        item.put("skillName", skillName);
        item.put("minutes", lesson.get("minutes") instanceof Number m ? m.intValue() : 10);
        item.put("exerciseCount", exerciseCount);
        item.put("completedCount", cappedCompleted);
        item.put("masteryLevel", masteryLevel);
        item.put("status", status);
        items.add(item);
      }
    }
    return items;
  }

  public List<Map<String, Object>> lessons(String topicId) {
    var result = new ArrayList<Map<String, Object>>();
    if ("topic-num10".equals(topicId)) {
      result.addAll(num01Lessons(topicId));
      result.addAll(num02Lessons(topicId));
      result.addAll(num03Lessons(topicId));
    }
    for (var skill : ADDED_SKILLS) if (skill.topicId().equals(topicId)) {
      for (var row : repo.rows(Sql.LESSON_BY_CODES, skill.lessonCode(), skill.skillCode())) {
        var details=new java.util.LinkedHashMap<String,Object>();
        details.put("id",skill.publicSkill()); details.put("code",skill.skillCode()); details.put("name",row.get("skill_name"));
        details.put("observableIndicator",Objects.toString(row.get("observable_indicator"),""));
        details.put("prerequisiteSkillIds",repo.rows(Sql.PREREQUISITE_CODES,skill.skillCode()).stream().map(p -> "skill-"+String.valueOf(p.get("code")).toLowerCase(java.util.Locale.ROOT)).toList());
        var outcomes=skill.skillCode().startsWith("OPS-") ? repo.rows(Sql.OUTCOMES_BY_SKILL,skill.skillCode()) : List.<Map<String,Object>>of();
        var primary=outcomes.stream().filter(o -> skill.outcomeCode().equals(o.get("code"))).findFirst();
        details.put("learningOutcome",Map.of("id","outcome-"+skill.outcomeCode().toLowerCase(java.util.Locale.ROOT),"code",skill.outcomeCode(),"description",primary.isPresent() ? Objects.toString(primary.get().get("description"),"") : Objects.toString(row.get("outcome_description"),"")));
        if(!outcomes.isEmpty()) details.put("additionalLearningOutcomes",outcomes.stream().filter(o -> !skill.outcomeCode().equals(o.get("code"))).map(o -> Map.of("id","outcome-"+String.valueOf(o.get("code")).toLowerCase(java.util.Locale.ROOT),"code",o.get("code"),"description",Objects.toString(o.get("description"),""))).toList());
        result.add(Map.of("id",skill.publicLesson(),"topicId",topicId,"code",skill.lessonCode(),"title",row.get("title"),
            "summary",Objects.toString(row.get("description"),""),"minutes",skill.skillCode().startsWith("OPS-") ? 12 : 14,"skills",List.of(Map.of("role","PRIMARY","skill",details))));
      }
    }
    return result;
  }

  private List<Map<String, Object>> num01Lessons(String topicId) {
    return repo.rows(Sql.LESSON_BY_CODES, NUM01_LESSON_CODE, NUM01_SKILL_CODE)
        .stream().map(row -> Map.<String, Object>of("id", NUM01_LESSON_ID, "topicId", topicId,
            "code", NUM01_LESSON_CODE, "title", row.get("title"), "summary", Objects.toString(row.get("description"), ""),
            "minutes", 12, "skills", List.of(Map.of("role", "PRIMARY", "skill", Map.of(
                "id", "skill-num-01", "code", NUM01_SKILL_CODE, "name", row.get("skill_name"),
                "observableIndicator", Objects.toString(row.get("observable_indicator"), ""), "learningOutcome", Map.of(
                    "id", "outcome-m1-n01", "code", "M1-N01", "description", Objects.toString(row.get("outcome_description"), ""))))))).toList();
  }

  private List<Map<String, Object>> num02Lessons(String topicId) {
    return repo.rows(Sql.LESSON_BY_CODES, NUM02_LESSON_CODE, NUM02_SKILL_CODE)
        .stream().map(row -> Map.<String, Object>of("id", NUM02_LESSON_ID, "topicId", topicId,
            "code", NUM02_LESSON_CODE, "title", row.get("title"), "summary", Objects.toString(row.get("description"), ""),
            "minutes", 10, "skills", List.of(Map.of("role", "PRIMARY", "skill", Map.of(
                "id", "skill-num-02", "code", NUM02_SKILL_CODE, "name", row.get("skill_name"),
                "observableIndicator", Objects.toString(row.get("observable_indicator"), ""), "learningOutcome", Map.of(
                    "id", "outcome-m1-n01", "code", "M1-N01", "description", Objects.toString(row.get("outcome_description"), ""))))))).toList();
  }

  private List<Map<String, Object>> num03Lessons(String topicId) {
    return repo.rows(Sql.LESSON_BY_CODES, NUM03_LESSON_CODE, NUM03_SKILL_CODE)
        .stream().map(row -> Map.<String, Object>of("id", NUM03_LESSON_ID, "topicId", topicId,
            "code", NUM03_LESSON_CODE, "title", row.get("title"), "summary", Objects.toString(row.get("description"), ""),
            "minutes", 10, "skills", List.of(Map.of("role", "PRIMARY", "skill", Map.of(
                "id", "skill-num-03", "code", NUM03_SKILL_CODE, "name", row.get("skill_name"),
                "observableIndicator", Objects.toString(row.get("observable_indicator"), ""), "learningOutcome", Map.of(
                    "id", "outcome-m1-n01", "code", "M1-N01", "description", Objects.toString(row.get("outcome_description"), ""))))))).toList();
  }

  public Map<String, Object> lesson(String id) {
    var skill = addedSkill(id);
    return lessons(skill == null ? "topic-num10" : skill.topicId()).stream().filter(item -> id.equals(item.get("id"))).findFirst()
        .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài học."));
  }

  String lessonCode(String publicId) {
    return String.valueOf(lesson(publicId).get("code"));
  }

  long lessonDatabaseId(String publicId) {
    return repo.id(Sql.LESSON_ID_BY_CODE, lessonCode(publicId));
  }

  private static final Set<String> YOUTUBE_HOSTS = Set.of(
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtube-nocookie.com",
      "www.youtube-nocookie.com",
      "youtu.be");
  private static final Pattern YOUTUBE_ID_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{11}$");

  public Map<String, Object> material(String lessonId) {
    var lessonData = lesson(lessonId);
    String code = String.valueOf(lessonData.get("code"));
    String materialId = NUM01_LESSON_ID.equals(lessonId)
        ? "material-num-count"
        : NUM02_LESSON_ID.equals(lessonId)
            ? "material-lesson-num-read"
            : NUM03_LESSON_ID.equals(lessonId)
                ? "material-lesson-num-write"
                : "material-" + lessonId;

    var approvedRows = repo.rows(Sql.APPROVED_LESSON_MATERIALS, code);
    if (!approvedRows.isEmpty()) {
      return buildApprovedLessonMaterial(materialId, lessonId, String.valueOf(lessonData.get("title")), approvedRows);
    }

    var added = addedSkill(lessonId);
    if (added != null) {
      var components = repo.rows(Sql.MATERIAL_COMPONENTS_BY_CODES, added.lessonCode(), added.materialCode());
      if (components.isEmpty()) throw new IllegalArgumentException("Không tìm thấy học liệu.");
      return Map.of("id", materialId, "lessonId", lessonId, "title", components.get(0).get("title"),
          "components", components.stream().map(row -> Map.of("type", row.get("component_type"),"text",repo.object(row.get("content")).get("text"))).toList(),
          "video",Map.of("kind","NONE"));
    }
    if (NUM02_LESSON_ID.equals(lessonId) || NUM03_LESSON_ID.equals(lessonId)) {
      boolean writing = NUM03_LESSON_ID.equals(lessonId);
      var components = repo.rows(Sql.MATERIAL_COMPONENTS_BY_CODES, writing ? NUM03_LESSON_CODE : NUM02_LESSON_CODE, writing ? "MAT-NUM-WRITE" : "MAT-NUM-READ");
      if (components.isEmpty()) throw new IllegalArgumentException("Không tìm thấy học liệu.");
      return Map.of("id", materialId, "lessonId", lessonId, "title", components.get(0).get("title"),
          "components", components.stream().map(row -> Map.of("type", row.get("component_type"),
              "text", repo.object(row.get("content")).get("text"))).toList(), "video", Map.of("kind", "NONE"));
    }
    var row = repo.one(Sql.MATERIAL_BY_CODES, code, NUM01_MATERIAL_CODE);
    return Map.of("id", materialId, "lessonId", lessonId, "title", row.get("title"),
        "components", List.of(Map.of("type", "TEXT", "text", repo.object(row.get("content")).get("text"))),
        "video", Map.of("kind", "NONE"));
  }

  private Map<String, Object> buildApprovedLessonMaterial(
      String materialId, String lessonId, String lessonTitle, List<Map<String, Object>> rows) {
    List<Map<String, Object>> components = new ArrayList<>();
    Map<String, Object> primaryVideo = Map.of("kind", "NONE");
    String title = Objects.toString(rows.get(0).get("title"), lessonTitle);

    for (var row : rows) {
      String type = Objects.toString(row.get("component_type"), "TEXT").trim().toUpperCase(Locale.ROOT);
      String materialTitle = Objects.toString(row.get("title"), lessonTitle);
      Map<String, Object> content = parseContent(row.get("content"));

      String text = trimOrNull(content.get("text"));
      String url = safeMediaUrl(firstNonBlank(row.get("storage_url"), content.get("url"), content.get("src")));
      String mimeType = trimOrNull(row.get("mime_type"));
      String altText = trimOrNull(row.get("alt_text"));
      String transcript = trimOrNull(row.get("transcript"));
      String youtubeId = ("VIDEO".equals(type) || "EMBED".equals(type)) ? extractYouTubeId(url) : null;

      if ("NONE".equals(primaryVideo.get("kind")) && ("VIDEO".equals(type) || ("EMBED".equals(type) && youtubeId != null))) {
        if (youtubeId != null) {
          primaryVideo = Map.of("kind", "YOUTUBE", "videoId", youtubeId, "title", materialTitle);
        } else if (url != null) {
          primaryVideo = Map.of("kind", "LOCAL", "src", url, "title", materialTitle);
        }
      }

      var item = new LinkedHashMap<String, Object>();
      item.put("type", type);
      item.put("materialTitle", materialTitle);
      if (text != null) item.put("text", text);
      if (url != null) item.put("url", url);
      if (mimeType != null) item.put("mimeType", mimeType);
      if (altText != null) item.put("altText", altText);
      if (transcript != null) item.put("transcript", transcript);
      if (youtubeId != null) item.put("youtubeId", youtubeId);
      components.add(item);
    }

    return Map.of(
        "id", materialId,
        "lessonId", lessonId,
        "title", title,
        "components", components,
        "video", primaryVideo);
  }

  private Map<String, Object> parseContent(Object raw) {
    if (raw == null) return Map.of();
    String text = String.valueOf(raw).trim();
    if (text.isEmpty() || "null".equals(text)) return Map.of();
    try {
      Map<String, Object> parsed = repo.object(text);
      return parsed == null ? Map.of() : parsed;
    } catch (RuntimeException ignored) {
      return Map.of();
    }
  }

  private static String trimOrNull(Object value) {
    if (value == null) return null;
    String s = String.valueOf(value).trim();
    return s.isEmpty() ? null : s;
  }

  private static String firstNonBlank(Object... values) {
    for (Object value : values) {
      String s = trimOrNull(value);
      if (s != null) return s;
    }
    return null;
  }

  static String safeMediaUrl(String url) {
    if (url == null) return null;
    String trimmed = url.trim();
    String lower = trimmed.toLowerCase(Locale.ROOT);
    boolean allowed = lower.startsWith("https://") || lower.startsWith("http://") || trimmed.startsWith("/");
    if (!allowed || trimmed.chars().anyMatch(ch -> ch < 32 || Character.isWhitespace(ch))) {
      return null;
    }
    return trimmed;
  }

  static String extractYouTubeId(String url) {
    if (url == null) return null;
    try {
      URI uri = URI.create(url.trim());
      String host = uri.getHost();
      if (host == null) return null;
      String normalizedHost = host.toLowerCase(Locale.ROOT);
      if (!YOUTUBE_HOSTS.contains(normalizedHost)) return null;
      String path = uri.getPath() == null ? "" : uri.getPath();
      String candidate = null;
      if ("youtu.be".equals(normalizedHost)) {
        String[] parts = path.split("/");
        candidate = parts.length >= 2 ? parts[1] : null;
      } else if (path.startsWith("/embed/") || path.startsWith("/shorts/")) {
        String[] parts = path.split("/");
        candidate = parts.length >= 3 ? parts[2] : null;
      } else if ("/watch".equals(path) && uri.getQuery() != null) {
        for (String param : uri.getQuery().split("&")) {
          if (param.startsWith("v=")) {
            candidate = param.substring(2);
            break;
          }
        }
      }
      return candidate != null && YOUTUBE_ID_PATTERN.matcher(candidate).matches() ? candidate : null;
    } catch (IllegalArgumentException ignored) {
      return null;
    }
  }

  public List<Map<String, Object>> practiceExercises(String lessonId) {
    if (NUM02_LESSON_ID.equals(lessonId) || NUM03_LESSON_ID.equals(lessonId) || addedSkill(lessonId) != null) {
      return repo.rows(Sql.ORDERED_PRACTICE_QUESTIONS, lessonCode(lessonId)).stream()
          .map(row -> repo.object(row.get("question"))).toList();
    }
    return repo.exercises(Sql.PRACTICE_EXERCISE_CLAUSE, lessonCode(lessonId))
        .stream().map(row -> repo.object(row.get("question"))).toList();
  }

  public Map<String, Object> assessment(String lessonId) {
    lesson(lessonId);
    var added = addedSkill(lessonId);
    if (added != null) {
      var rows = repo.rows(Sql.ASSESSMENT_BY_CODES, added.lessonCode(), added.skillCode());
      if (rows.size() != 1) throw new IllegalStateException("Không thể xác định bài kiểm tra.");
      var row = rows.get(0);
      var sets = repo.rows(Sql.ASSESSMENT_SETS, row.get("id"), row.get("skill_id"), row.get("lesson_id"));
      var defaults = VersionedAssessmentSets.published(repo, sets.stream().filter(s -> "A".equals(s.get("set_code")) && ((Number)s.get("version_number")).intValue() == 1).toList());
      if (defaults.size() != 1) throw new IllegalStateException("Thiếu bộ câu hỏi kiểm tra.");
      var questions = defaults.get(0).questions().stream().map(q -> repo.object(repo.exerciseByVersion(((Number)q.get("version_numeric_id")).longValue()).get("question"))).toList();
      return Map.of("id",added.assessmentId(),"lessonId",lessonId,"title",row.get("title"),"description",Objects.toString(row.get("description"),""),"exercises",questions);
    }
    if (NUM03_LESSON_ID.equals(lessonId)) {
      var exercises = repo.exercises(Sql.ASSESSMENT_SET_CLAUSE, "ASMT-N03-%");
      if (exercises.size() != 11) throw new IllegalStateException("Thiếu câu hỏi kiểm tra viết số.");
      return Map.of("id", "assessment-skill-num-03", "lessonId", lessonId,
          "title", "Kiểm tra viết/chọn ký hiệu số từ 0 đến 10", "description", "Em hãy tự làm từng câu nhé.",
          "exercises", exercises.stream().map(row -> repo.object(row.get("question"))).toList());
    }
    if (NUM02_LESSON_ID.equals(lessonId)) {
      var exercises = repo.exercises(Sql.ASSESSMENT_SET_CLAUSE, "ASMT-N02-%");
      if (exercises.size() != 11) throw new IllegalStateException("Thiếu câu hỏi kiểm tra đọc số.");
      return Map.of("id", "assessment-skill-num-02", "lessonId", lessonId,
          "title", "Kiểm tra đọc số từ 0 đến 10", "description", "Em hãy tự làm từng câu nhé.",
          "exercises", exercises.stream().map(row -> repo.object(row.get("question"))).toList());
    }
    var exercises = repo.exercises(Sql.ASSESSMENT_SET_A_CLAUSE);
    return Map.of("id", "assessment-num-01-a", "lessonId", lessonId,
        "title", "Kiểm tra đếm đối tượng trong phạm vi 10",
        "description", "Em sẽ làm 5 nhiệm vụ độc lập. Bài kiểm tra không có gợi ý.",
        "exercises", exercises.stream().map(row -> repo.object(row.get("question"))).toList());
  }
}
