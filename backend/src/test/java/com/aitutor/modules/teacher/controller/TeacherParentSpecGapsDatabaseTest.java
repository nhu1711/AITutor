package com.aitutor.modules.teacher.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Covers the Teacher/Parent steps that the use case specifications describe and that were
 * previously missing: recommendation due dates and group review (UC-18), separate assisted
 * Practice/AI support counts (UC-14/15/20), period filters for the learning profile (UC-15 3b)
 * and the Parent skill history with recorded Mastery history (UC-22 7a).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherParentSpecGapsDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  private String suffix;
  private long gradeId;
  private Map<String, Object> exercise;

  private void baseFixture() {
    suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    gradeId = db.queryForObject("select id from aitutor.grades where grade_number=1", Long.class);
    exercise = db.queryForMap("select e.id exercise_id,v.id version_id,le.lesson_id,s.code skill_code "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.skills s on s.id=es.skill_id "
        + "where s.code='NUM-01' and s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' "
        + "and l.status='PUBLISHED' and (select count(*) from aitutor.exercise_skills x where x.exercise_id=e.id)=1 "
        + "order by e.id,v.version_number desc limit 1", gradeId);
  }

  private long teacher(String name) {
    return db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,"
        + "teacher_approval_status) values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        name + "-" + suffix, name);
  }

  private long student(String name) {
    return db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, name + "-" + suffix, name, gradeId);
  }

  private long classroom(long teacherId, List<Long> students) {
    long id = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Spec gaps", "GAP-" + suffix, gradeId, teacherId);
    for (long studentId : students)
      db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", id, studentId);
    return id;
  }

  private long practiceAttempt(long studentId, boolean correct, int hints, String submittedAgo) {
    return db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,hint_count,started_at,submitted_at) values(?,?,?,?,'PRACTICE','SUBMITTED',?,?,?,"
        + "now()-(?::interval)-interval '1 minute',now()-(?::interval)) returning id", Long.class,
        studentId, exercise.get("exercise_id"), exercise.get("version_id"), exercise.get("lesson_id"),
        correct, correct ? 1 : 0, hints, submittedAgo, submittedAgo);
  }

  private void aiSupport(long attemptId, int level) {
    db.update("insert into aitutor.hint_usages(attempt_id,level,source,displayed_content) "
        + "values(?,?,'AI','{\"text\":\"fixture\"}'::jsonb)", attemptId, level);
  }

  private void evidence(long attemptId) {
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "select ?,id,'Fixture observation',1 from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE'",
        attemptId);
  }

  @Test
  void assistedPracticeAiSupportAndProfilePeriodAreReportedSeparately() throws Exception {
    baseFixture();
    long teacherId = teacher("gap-teacher");
    long studentId = student("gap-student");
    long classId = classroom(teacherId, List.of(studentId));
    // hint_count is synced from hint_usages by the trg_hint_count trigger, so one AI usage = one hint.
    long older = practiceAttempt(studentId, false, 0, "10 days");
    aiSupport(older, 1);
    practiceAttempt(studentId, true, 0, "1 hour");

    JsonNode progress = json.readTree(mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .session(session(teacherId))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    JsonNode row = progress.path("students").get(0);
    assertEquals(2, row.path("practiceAttempts").asInt());
    assertEquals(1, row.path("practiceCorrect").asInt());
    assertEquals(50, row.path("practiceAccuracyPercent").asInt());
    assertEquals(1, row.path("practiceHintUses").asInt());
    assertEquals(1, row.path("practiceAiSupportUses").asInt());
    assertTrue(row.path("assessmentAccuracyPercent").isNull(), "No Assessment yet stays null, not 0%");

    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId).param("activity", "ASSESSMENT")
        .session(session(teacherId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.students[0].practiceAttempts").value(0));

    String skillCode = exercise.get("skill_code").toString();
    JsonNode all = skill(json.readTree(mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId)
        .session(session(teacherId))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString()),
        skillCode);
    assertEquals(2, all.path("practiceAttempts").asInt());
    assertEquals(1, all.path("practiceAiSupportUses").asInt());

    String from = Instant.now().minus(1, ChronoUnit.DAYS).toString();
    JsonNode periodResponse = json.readTree(mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId)
        .param("from", from).session(session(teacherId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    JsonNode recent = skill(periodResponse, skillCode);
    assertEquals(1, recent.path("practiceAttempts").asInt());
    assertEquals(0, recent.path("practiceAiSupportUses").asInt());
    assertEquals(from, periodResponse.path("from").asText());
    mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId).param("from", from).param("to", from)
        .session(session(teacherId))).andExpect(status().isBadRequest());

    JsonNode history = json.readTree(mvc.perform(get("/api/v1/teacher/students/{id}/skills/{code}/history",
        studentId, skillCode).session(session(teacherId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(2, history.path("practice").size());
    int aiTotal = 0;
    for (JsonNode attempt : history.path("practice")) aiTotal += attempt.path("aiSupportCount").asInt();
    assertEquals(1, aiTotal);
    mvc.perform(get("/api/v1/teacher/students/{id}/skills/{code}/history", studentId, skillCode)
        .param("from", from).session(session(teacherId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.practice.length()").value(1));
    mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId)
        .param("from", from).param("to", from).session(session(teacherId))).andExpect(status().isBadRequest());

    long otherTeacher = teacher("gap-other-teacher");
    mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId).param("from", from)
        .session(session(otherTeacher))).andExpect(status().isForbidden());
  }

  /** The open suggestions of the class: one per question a student currently has wrong. */
  private List<Map<String, Object>> openSuggestions(long teacherId, long classId) throws Exception {
    JsonNode all = json.readTree(mvc.perform(get("/api/v1/teacher/classes/{id}/recommendations", classId)
        .session(session(teacherId))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    List<Map<String, Object>> refs = new ArrayList<>();
    for (JsonNode item : all) {
      if (!"PENDING".equals(item.path("status").asText())) continue;
      refs.add(Map.of("studentId", item.path("studentId").asLong(), "exerciseId", item.path("exerciseId").asLong(),
          "attemptId", item.path("attemptId").asLong()));
    }
    return refs;
  }

  @Test
  void recommendationsCanBeReviewedWithDueDateAndForAGroup() throws Exception {
    baseFixture();
    long teacherId = teacher("gap-rec-teacher");
    long first = student("gap-rec-a");
    long second = student("gap-rec-b");
    long third = student("gap-rec-c");
    long classId = classroom(teacherId, List.of(first, second, third));
    for (long studentId : List.of(first, second, third)) {
      practiceAttempt(studentId, false, 0, "20 minutes");
      practiceAttempt(studentId, false, 0, "10 minutes");
    }
    List<Map<String, Object>> groupRefs = new ArrayList<>();
    Map<String, Object> thirdRef = null;
    for (Map<String, Object> ref : openSuggestions(teacherId, classId)) {
      if ((long) ref.get("studentId") == third) thirdRef = ref;
      else groupRefs.add(ref);
    }
    assertEquals(2, groupRefs.size(), "One suggestion per student for the question they got wrong");
    assertNotNull(thirdRef);

    // UC-18 step 4-6: due date is validated and stored on the created Practice assignment.
    String pastDue = json.writeValueAsString(Map.of("items", List.of(thirdRef), "decision", "ACCEPTED",
        "title", "Due date review", "dueAt", Instant.now().minus(1, ChronoUnit.HOURS).toString()));
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(pastDue))
        .andExpect(status().isBadRequest());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.recommendations where classroom_id=? "
        + "and status<>'PENDING'", Integer.class, classId));
    Instant due = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
    String withDue = json.writeValueAsString(Map.of("items", List.of(thirdRef), "decision", "ACCEPTED",
        "title", "Due date review", "dueAt", due.toString()));
    long singleAssignment = json.readTree(mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch",
        classId).session(session(teacherId)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(withDue)).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString()).path("assignmentIds").get(0).asLong();
    assertEquals(due, db.queryForObject("select due_at from aitutor.assignments where id=?",
        java.sql.Timestamp.class, singleAssignment).toInstant());

    // UC-18 step 4: students who review the same exercise share one assignment.
    String batch = json.writeValueAsString(Map.of("items", groupRefs, "decision", "ACCEPTED",
        "title", "Group review", "dueAt", due.toString()));
    long otherTeacher = teacher("gap-rec-other");
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(otherTeacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
        .andExpect(status().isForbidden());
    JsonNode result = json.readTree(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACCEPTED"))
        .andReturn().getResponse().getContentAsString());
    assertEquals(1, result.path("assignmentIds").size());
    long groupAssignment = result.path("assignmentIds").get(0).asLong();
    assertEquals(2, db.queryForObject("select count(*) from aitutor.assignment_students where assignment_id=?",
        Integer.class, groupAssignment));
    assertEquals(2, db.queryForObject("select count(*) from aitutor.recommendations where assignment_id=? "
        + "and status='ACCEPTED'", Integer.class, groupAssignment));
    // Already decided: asking again is refused.
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(batch))
        .andExpect(status().isBadRequest());
  }

  @Test
  void rejectedGroupReviewCreatesNoAssignment() throws Exception {
    baseFixture();
    long teacherId = teacher("gap-reject-teacher");
    long first = student("gap-reject-a");
    long second = student("gap-reject-b");
    long classId = classroom(teacherId, List.of(first, second));
    for (long studentId : List.of(first, second)) {
      practiceAttempt(studentId, false, 0, "20 minutes");
      practiceAttempt(studentId, false, 0, "10 minutes");
    }
    List<Map<String, Object>> refs = openSuggestions(teacherId, classId);
    assertEquals(2, refs.size());
    long before = db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Long.class, classId);
    List<Map<String, Object>> duplicated = new ArrayList<>(refs);
    duplicated.add(refs.get(0));
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("items", duplicated, "decision", "REJECTED"))))
        .andExpect(status().isBadRequest());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.recommendations where "
        + "classroom_id=? and status<>'PENDING'", Integer.class, classId), "A rejected batch changes nothing");
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/review-batch", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("items", refs, "decision", "REJECTED"))))
        .andExpect(status().isOk()).andExpect(jsonPath("$.assignmentIds").isEmpty());
    assertEquals(before, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Long.class, classId));
    assertEquals(refs.size(), db.queryForObject("select count(*) from aitutor.recommendations where "
        + "classroom_id=? and status='REJECTED'", Integer.class, classId));
  }

  @Test
  void parentSeesSkillHistoryWithRecordedMasteryOnlyForLinkedChild() throws Exception {
    baseFixture();
    long studentId = student("gap-parent-child");
    long parentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at) "
        + "values(?,?,'PARENT','ACTIVE',now()) returning id", Long.class, "gap-parent-" + suffix, "Gap parent");
    long strangerId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at) "
        + "values(?,?,'PARENT','ACTIVE',now()) returning id", Long.class, "gap-stranger-" + suffix, "Gap stranger");
    db.update("insert into aitutor.parent_student_links(parent_id,student_id) values(?,?)", parentId, studentId);
    long skillId = db.queryForObject("select id from aitutor.skills where code='NUM-01'", Long.class);
    long attemptId = practiceAttempt(studentId, true, 1, "2 hours");
    aiSupport(attemptId, 1);
    db.update("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,"
        + "independent_correct_count,last_assessed_at) values(?,?,'NEARLY_MASTERED',0.8,2,4,now())", studentId, skillId);
    long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'",
        Long.class);
    long lessonId = db.queryForObject("select id from aitutor.lessons where code='L-NUM-COUNT'", Long.class);
    snapshot(assessmentId, studentId, skillId, lessonId, 1, "40 days", 2, "DEVELOPING");
    snapshot(assessmentId, studentId, skillId, lessonId, 2, "1 hour", 4, "NEARLY_MASTERED");

    JsonNode history = json.readTree(mvc.perform(get("/api/v1/parent/children/{id}/skills/{code}/history",
        studentId, "NUM-01").session(session(parentId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals("NEARLY_MASTERED", history.path("currentMasteryLevel").asText());
    assertEquals(1, history.path("practice").size());
    assertEquals(1, history.path("practice").get(0).path("aiSupportCount").asInt());
    assertEquals(1, history.path("assessments").size(), "Default period is the last 30 days");
    assertEquals(1, history.path("masteryHistory").size());
    assertEquals("NEARLY_MASTERED", history.path("masteryHistory").get(0).path("masteryLevel").asText());

    String from = java.time.LocalDate.now(java.time.ZoneOffset.UTC).minusDays(60).toString();
    mvc.perform(get("/api/v1/parent/children/{id}/skills/{code}/history", studentId, "NUM-01")
        .param("from", from).session(session(parentId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.masteryHistory.length()").value(2))
        .andExpect(jsonPath("$.masteryHistory[0].masteryLevel").value("DEVELOPING"))
        .andExpect(jsonPath("$.assessments.length()").value(2));

    mvc.perform(get("/api/v1/parent/children/{id}/report", studentId).session(session(parentId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.aiSupportUses").value(1));
    mvc.perform(get("/api/v1/parent/children/{id}/skills/{code}/history", studentId, "NUM-01")
        .session(session(strangerId))).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/parent/children/{id}/skills/{code}/history", studentId, "NOT-A-SKILL")
        .session(session(parentId))).andExpect(status().isBadRequest());
    assertEquals("NEARLY_MASTERED", db.queryForObject("select mastery_level from aitutor.mastery "
        + "where student_id=? and skill_id=?", String.class, studentId, skillId), "Reads do not change Mastery");
  }

  private void snapshot(long assessmentId, long studentId, long skillId, long lessonId, int attemptNumber,
      String ago, int correct, String level) {
    var session = db.queryForMap("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,"
        + "lesson_id,question_set_version,attempt_number,status,started_at,completed_at,correct_count,total_count) "
        + "values(?,?,?,?,'spec-gap-fixture',?,'COMPLETED',date_trunc('second',now()-(?::interval)-interval '5 minutes'),"
        + "date_trunc('second',now()-(?::interval)),?,5) returning id,completed_at", assessmentId, studentId, skillId,
        lessonId, attemptNumber, ago, ago, correct);
    db.update("insert into aitutor.assessment_result_snapshots(session_id,student_id,skill_id,policy_id,"
        + "policy_version,mastery_level,question_count,valid_count,correct_count,independent_correct_count,"
        + "representation_count,normalized_score,evidence_summary,completed_at) "
        + "values(?,?,?,'fixture-policy','v1',?,5,5,?,?,2,?,'{}'::jsonb,?)", session.get("id"), studentId, skillId,
        level, correct, correct, correct / 5.0, session.get("completed_at"));
  }

  private JsonNode skill(JsonNode learning, String code) {
    for (JsonNode skill : learning.path("skills")) if (code.equals(skill.path("skillCode").asText())) return skill;
    throw new AssertionError("Skill " + code + " missing");
  }

  private MockHttpSession session(long userId) {
    var session = new MockHttpSession();
    session.setAttribute("userId", userId);
    return session;
  }
}
