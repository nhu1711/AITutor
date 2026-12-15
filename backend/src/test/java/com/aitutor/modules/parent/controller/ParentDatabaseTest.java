package com.aitutor.modules.parent.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.aitutor.testsupport.DatabaseUserFixtures;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.time.ZoneId;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class ParentDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  @Test
  void studentIssuedCodeLinksOnlyItsParentAndParentDataCanBeReadBack() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-parent-" + suffix, "Parent test student", gradeId);
    long parentId = parent(suffix, "one");
    long strangerId = parent(suffix, "two");

    mvc.perform(get("/api/v1/parent/children/{id}/progress", studentId).session(session(parentId)))
        .andExpect(status().isForbidden());
    String codeResponse = mvc.perform(post("/api/v1/parent/link-code").session(session(studentId)).with(csrf()))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.expiresAt").exists())
        .andReturn().getResponse().getContentAsString();
    mvc.perform(post("/api/v1/parent/link-code").session(session(studentId)))
        .andExpect(status().isForbidden());
    JsonNode code = json.readTree(codeResponse);
    String rawCode = code.path("code").asText();
    String hash = db.queryForObject("select code_hash from aitutor.parent_link_codes where student_id=?",
        String.class, studentId);
    assertFalse(rawCode.equals(hash));

    db.update("update aitutor.parent_link_codes set created_at=now()-interval '1 day', "
        + "expires_at=now()-interval '1 second' "
        + "where student_id=? and code_hash=?", studentId, hash);
    mvc.perform(post("/api/v1/parent/links").session(session(strangerId)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(java.util.Map.of("code", rawCode))))
        .andExpect(status().isBadRequest());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.parent_student_links "
        + "where student_id=?", Integer.class, studentId));
    String renewedCodeResponse = mvc.perform(post("/api/v1/parent/link-code")
        .session(session(studentId)).with(csrf()))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
    rawCode = json.readTree(renewedCodeResponse).path("code").asText();

    mvc.perform(post("/api/v1/parent/links").session(session(parentId)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(java.util.Map.of("code", rawCode))))
        .andExpect(status().isCreated()).andExpect(jsonPath("$.studentId").value(studentId));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.parent_student_links where parent_id=? and student_id=?",
        Integer.class, parentId, studentId));
    long skillId = db.queryForObject("select id from aitutor.skills where code='NUM-01' "
        + "and review_status='APPROVED'", Long.class);
    var exercise = db.queryForMap("select e.id exercise_id,v.id version_id,le.lesson_id from aitutor.exercises e "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id join aitutor.exercise_skills es "
        + "on es.exercise_id=e.id join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id where es.skill_id=? and e.status='APPROVED' "
        + "and l.status='PUBLISHED' order by e.id limit 1", skillId);
    db.update("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,context,status,"
        + "is_correct,score,hint_count,started_at,submitted_at) values(?,?,?,?,'PRACTICE','SUBMITTED',true,1,2,"
        + "(date_trunc('day', now() at time zone 'Asia/Jakarta') + interval '10 minutes') at time zone 'Asia/Jakarta',"
        + "(date_trunc('day', now() at time zone 'Asia/Jakarta') + interval '15 minutes') at time zone 'Asia/Jakarta')",
        studentId, exercise.get("exercise_id"),
        exercise.get("version_id"), exercise.get("lesson_id"));
    db.update("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,"
        + "independent_correct_count,last_assessed_at) values(?,?,'DEVELOPING',0.6,3,2,now()-interval '1 day')",
        studentId, skillId);
    long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'",
        Long.class);
    long assessmentSkillId = db.queryForObject("select id from aitutor.skills where code='NUM-01'", Long.class);
    long lessonId = db.queryForObject("select id from aitutor.lessons where code='L-NUM-COUNT'", Long.class);
    db.update("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,"
        + "question_set_version,attempt_number,status,started_at,completed_at,correct_count,total_count) "
        + "values(?,?,?,?,'parent-report-fixture',1,'COMPLETED',"
        + "(date_trunc('day', now() at time zone 'Asia/Jakarta') + interval '16 minutes') at time zone 'Asia/Jakarta',"
        + "(date_trunc('day', now() at time zone 'Asia/Jakarta') + interval '20 minutes') at time zone 'Asia/Jakarta',3,5)",
        assessmentId, studentId, assessmentSkillId, lessonId);
    long teacherId = DatabaseUserFixtures.approvedTeacher(db);
    long assignmentId = db.queryForObject("insert into aitutor.assignments(teacher_id,title,assignment_type,status,assigned_at) "
        + "values(?,'Parent report fixture','PRACTICE','PUBLISHED',now()) returning id", Long.class, teacherId);
    db.update("insert into aitutor.assignment_items(assignment_id,exercise_id,order_index) values(?,?,1)",
        assignmentId, exercise.get("exercise_id"));
    db.update("insert into aitutor.assignment_students(assignment_id,student_id,status,completed_at) "
        + "values(?,?,'COMPLETED',now())", assignmentId, studentId);
    LocalDate today = LocalDate.now(ZoneId.of("Asia/Jakarta"));
    mvc.perform(get("/api/v1/parent/children/{id}/progress", studentId).session(session(parentId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.studentId").value(studentId))
        .andExpect(jsonPath("$.activities.length()").value(2))
        .andExpect(jsonPath("$.assignments.length()").value(1))
        .andExpect(jsonPath("$.assignments[0].assignmentId").value(assignmentId));
    mvc.perform(get("/api/v1/parent/children/{id}/assignments", studentId)
        .session(session(parentId))).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].assignmentId").value(assignmentId));
    mvc.perform(get("/api/v1/parent/children/{id}/assignments/{assignmentId}",
        studentId, assignmentId).session(session(parentId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("COMPLETED"))
        .andExpect(jsonPath("$.contentTitles[0]").isString())
        .andExpect(jsonPath("$.practiceAttempts").value(0));
    db.update("update aitutor.assignments set status='CLOSED' where id=?", assignmentId);
    long closedUnstartedId = db.queryForObject("insert into aitutor.assignments(teacher_id,title,assignment_type,status,assigned_at) "
        + "values(?,'Closed unstarted fixture','PRACTICE','CLOSED',now()-interval '2 days') returning id",
        Long.class, teacherId);
    db.update("insert into aitutor.assignment_students(assignment_id,student_id,status) values(?,?,'ASSIGNED')",
        closedUnstartedId, studentId);
    mvc.perform(get("/api/v1/parent/children/{id}/assignments", studentId)
        .session(session(parentId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].assignmentId").value(assignmentId));
    mvc.perform(get("/api/v1/parent/children/{id}/assignments/{assignmentId}",
        studentId, assignmentId).session(session(parentId))).andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("COMPLETED"));
    mvc.perform(get("/api/v1/parent/children/{id}/assignments/{assignmentId}",
        studentId, closedUnstartedId).session(session(parentId))).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/parent/children/{id}/assignments/{assignmentId}",
        studentId, assignmentId).session(session(strangerId))).andExpect(status().isForbidden());
    String progressBody = mvc.perform(get("/api/v1/parent/children/{id}/progress", studentId)
        .queryParam("from", today.toString()).queryParam("to", today.toString())
        .queryParam("timeZone", "Asia/Jakarta").session(session(parentId)))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    JsonNode progress = json.readTree(progressBody);
    JsonNode skillProgress = null;
    for (JsonNode item : progress.path("skills")) {
      if ("NUM-01".equals(item.path("skillCode").asText())) skillProgress = item;
    }
    org.junit.jupiter.api.Assertions.assertNotNull(skillProgress);
    assertEquals("DEVELOPING", skillProgress.path("masteryLevel").asText());
    assertEquals(1, skillProgress.path("practiceAttempts").asInt());
    assertEquals(1, skillProgress.path("practiceCorrect").asInt());
    assertEquals(2, skillProgress.path("hintUses").asInt());
    assertEquals(1, skillProgress.path("completedAssessments").asInt());
    assertEquals(3, skillProgress.path("latestAssessmentCorrect").asInt());
    assertEquals(5, skillProgress.path("latestAssessmentTotal").asInt());
    int priorMasteryRows = db.queryForObject("select count(*) from aitutor.mastery where student_id=? and skill_id=?",
        Integer.class, studentId, skillId);
    mvc.perform(get("/api/v1/parent/children/{id}/report", studentId)
        .queryParam("from", today.toString()).queryParam("to", today.toString())
        .queryParam("timeZone", "Asia/Jakarta").session(session(parentId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.practiceAttempts").value(1))
        .andExpect(jsonPath("$.practiceCorrect").value(1)).andExpect(jsonPath("$.practiceAccuracyPercent").value(100))
        .andExpect(jsonPath("$.hintUses").value(2)).andExpect(jsonPath("$.completedAssessments").value(1))
        .andExpect(jsonPath("$.assessmentCorrect").value(3)).andExpect(jsonPath("$.assessmentQuestions").value(5))
        .andExpect(jsonPath("$.assessmentAccuracyPercent").value(60)).andExpect(jsonPath("$.assignedWork").value(1))
        .andExpect(jsonPath("$.completedWork").value(1)).andExpect(jsonPath("$.studyTimeMs").value(540000));
    assertEquals(priorMasteryRows, db.queryForObject(
        "select count(*) from aitutor.mastery where student_id=? and skill_id=?", Integer.class, studentId, skillId));
    mvc.perform(get("/api/v1/parent/children/{id}/report?from={from}&to={to}", studentId,
        today.minusDays(10), today.minusDays(5)).session(session(parentId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.practiceAttempts").value(0))
        .andExpect(jsonPath("$.completedAssessments").value(0))
        .andExpect(jsonPath("$.practiceAccuracyPercent").value(nullValue()));
    mvc.perform(get("/api/v1/parent/children/{id}/progress", studentId).session(session(strangerId)))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/parent/children/{id}/report?from={from}&to={to}", studentId,
        today, today.minusDays(1)).session(session(parentId))).andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/parent/children/{id}/report?from={from}&to={to}&timeZone={zone}", studentId,
        today, today, "Unknown/TimeZone").session(session(parentId))).andExpect(status().isBadRequest());
    mvc.perform(post("/api/v1/parent/links").session(session(strangerId)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(java.util.Map.of("code", rawCode))))
        .andExpect(status().isBadRequest());
    mvc.perform(delete("/api/v1/parent/children/{id}", studentId).session(session(parentId)).with(csrf()))
        .andExpect(status().isNoContent());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.parent_student_links where parent_id=? and student_id=?",
        Integer.class, parentId, studentId));
    mvc.perform(get("/api/v1/parent/children/{id}/assignments/{assignmentId}",
        studentId, assignmentId).session(session(parentId))).andExpect(status().isForbidden());
  }

  private long parent(String suffix, String discriminator) {
    return db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at) "
        + "values(?,?,'PARENT','ACTIVE',now()) returning id", Long.class,
        "parent-" + discriminator + "-" + suffix, "Parent test");
  }

  private MockHttpSession session(long userId) {
    var session = new MockHttpSession();
    session.setAttribute("userId", userId);
    return session;
  }
}
