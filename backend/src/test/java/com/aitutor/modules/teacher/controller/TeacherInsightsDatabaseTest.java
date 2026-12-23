package com.aitutor.modules.teacher.controller;

import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.transaction.Transactional;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherInsightsDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  @Test
  void classInsightsAreScopedAndDoNotInventRecommendationsWithoutEvidence() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-insight-" + suffix, "Insight test teacher");
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-other-" + suffix, "Other teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-insight-" + suffix, "Insight test student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Insight test", "INSIGHT-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);

    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.students[0].studentId").value(studentId))
        .andExpect(jsonPath("$.students[0].masteredSkills").value(0));
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("activity", "ASSESSMENT").session(session(otherTeacherId)))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/teacher/classes/{id}/evidence-groups", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$").isArray());

    long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'",
        Long.class);
    long skillId = db.queryForObject("select es.skill_id from aitutor.assessment_exercises ae "
        + "join aitutor.exercise_skills es on es.exercise_id=ae.exercise_id "
        + "join aitutor.skills s on s.id=es.skill_id where ae.assessment_id=? "
        + "and s.grade_id=? and s.review_status='APPROVED' order by es.skill_id limit 1",
        Long.class, assessmentId, gradeId);
    long lessonId = db.queryForObject("select l.id from aitutor.lessons l join aitutor.topics t "
        + "on t.id=l.topic_id where t.grade_id=? and l.status='PUBLISHED' order by l.id limit 1",
        Long.class, gradeId);
    db.update("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,"
        + "independent_correct_count,last_assessed_at) values(?,?,'MASTERED',0.9,5,4,now())",
        studentId, skillId);
    db.update("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,"
        + "question_set_version,attempt_number,status,started_at,completed_at,correct_count,total_count) "
        + "values(?,?,?,?,'teacher-metrics-fixture',1,'COMPLETED',now()-interval '10 minutes',now(),4,5)",
        assessmentId, studentId, skillId, lessonId);
    long assignmentId = db.queryForObject("insert into aitutor.assignments(teacher_id,classroom_id,title,"
        + "assignment_type,status,assigned_at) values(?,?,'Metrics fixture','PRACTICE','PUBLISHED',now()) "
        + "returning id", Long.class, teacherId, classId);
    long assessmentAssignmentId = db.queryForObject("insert into aitutor.assignments(teacher_id,classroom_id,title,"
        + "assignment_type,status,assigned_at) values(?,?,'Assessment metrics fixture','ASSESSMENT','PUBLISHED',now()) "
        + "returning id", Long.class, teacherId, classId);
    db.update("insert into aitutor.assignment_items(assignment_id,assessment_id) values(?,?)",
        assessmentAssignmentId, assessmentId);
    var skill = db.queryForMap("select code from aitutor.skills where id=?", skillId);
    long exerciseId = db.queryForObject("select e.id from aitutor.exercises e join aitutor.exercise_skills es "
        + "on es.exercise_id=e.id where es.skill_id=? and e.status='APPROVED' order by e.id limit 1",
        Long.class, skillId);
    db.update("insert into aitutor.assignment_items(assignment_id,exercise_id) values(?,?)", assignmentId, exerciseId);
    db.update("insert into aitutor.assignment_students(assignment_id,student_id,status,completed_at) "
        + "values(?,?,'COMPLETED',now())", assignmentId, studentId);
    db.update("insert into aitutor.assignment_students(assignment_id,student_id,status) values(?,?,'ASSIGNED')",
        assessmentAssignmentId, studentId);
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.students[0].masteredSkills").value(1))
        .andExpect(jsonPath("$.students[0].assessedSkills").value(1))
        .andExpect(jsonPath("$.students[0].assignedWork").value(2))
        .andExpect(jsonPath("$.students[0].completedWork").value(1))
        .andExpect(jsonPath("$.students[0].assessmentAccuracyPercent").value(80));
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("skillCode", skill.get("code").toString()).param("activity", "PRACTICE")
        .session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.students[0].masteredSkills").value(1))
        .andExpect(jsonPath("$.students[0].assignedWork").value(1))
        .andExpect(jsonPath("$.students[0].completedWork").value(1))
        .andExpect(jsonPath("$.students[0].assessmentAccuracyPercent").value(nullValue()));
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("skillCode", skill.get("code").toString()).param("activity", "ASSESSMENT")
        .session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.students[0].assignedWork").value(1))
        .andExpect(jsonPath("$.students[0].assessmentAccuracyPercent").value(80));
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("from", "2027-01-01T00:00:00Z").param("to", "2028-01-01T00:00:00Z")
        .session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$.students[0].masteredSkills").value(1))
        .andExpect(jsonPath("$.students[0].assignedWork").value(0))
        .andExpect(jsonPath("$.students[0].assessmentAccuracyPercent").value(nullValue()));
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("activity", "UNKNOWN").session(session(teacherId)))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("skillCode", "OUTSIDE-GRADE").session(session(teacherId)))
        .andExpect(status().isBadRequest());
    mvc.perform(get("/api/v1/teacher/classes/{id}/progress", classId)
        .param("from", "2028-01-01T00:00:00Z").param("to", "2027-01-01T00:00:00Z")
        .session(session(teacherId)))
        .andExpect(status().isBadRequest());
    var refresh = mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    assertEquals("[]", refresh);
    assertNotEquals(teacherId, otherTeacherId);
  }

  @Test
  void studentLearningProfileReadsPracticeAssessmentHintsMasteryAndEvidenceForTeacherOnly() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-profile-" + suffix, "Profile test teacher");
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-profile-other-" + suffix, "Other profile teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-profile-" + suffix, "Profile test student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Profile test", "PROFILE-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);
    var skill = db.queryForMap("select id,code from aitutor.skills where code='NUM-01' and grade_id=? "
        + "and review_status='APPROVED'", gradeId);
    var exercise = db.queryForMap("select e.id exercise_id,v.id version_id,le.lesson_id,h.id hint_id "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id join aitutor.exercise_hints h on h.exercise_version_id=v.id "
        + "where es.skill_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "order by v.version_number desc,e.id limit 1", skill.get("id"));
    long practiceAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,"
        + "lesson_id,context,status,is_correct,score,hint_count,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,1,now()-interval '4 minutes',now()-interval '3 minutes') returning id",
        Long.class, studentId, exercise.get("exercise_id"), exercise.get("version_id"), exercise.get("lesson_id"));
    db.update("insert into aitutor.hint_usages(attempt_id,exercise_hint_id,level,source,displayed_content) "
        + "values(?,?,1,'EDITORIAL','{\"text\":\"Count each object once\"}'::jsonb)",
        practiceAttemptId, exercise.get("hint_id"));
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "select ?,id,'Recorded from observed answer interaction',1 from aitutor.error_types "
        + "where code='OBJECT_SELECTION_INCOMPLETE'", practiceAttemptId);
    db.update("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,"
        + "independent_correct_count,last_assessed_at) values(?,?,'DEVELOPING',0.4,1,0,now())",
        studentId, skill.get("id"));
    long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'", Long.class);
    long sessionId = db.queryForObject("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,"
        + "question_set_version,attempt_number,status,started_at,completed_at,correct_count,total_count) "
        + "values(?,?,?,?, 'profile-test',1,'COMPLETED',now()-interval '2 minutes',now(),3,5) returning id",
        Long.class, assessmentId, studentId, skill.get("id"), exercise.get("lesson_id"));
    db.update("insert into aitutor.assessment_session_questions(session_id,exercise_id,exercise_version_id,order_index) "
        + "values(?,?,?,1)", sessionId, exercise.get("exercise_id"), exercise.get("version_id"));
    long assessmentAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,"
        + "lesson_id,assessment_id,assessment_session_id,context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?,?,?,'ASSESSMENT','SUBMITTED',true,1,now()-interval '90 seconds',now()-interval '30 seconds') returning id",
        Long.class, studentId, exercise.get("exercise_id"), exercise.get("version_id"), exercise.get("lesson_id"),
        assessmentId, sessionId);

    JsonNode summary = json.readTree(mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId)
        .session(session(teacherId))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    JsonNode num01 = null;
    for (JsonNode item : summary.path("skills")) if ("NUM-01".equals(item.path("skillCode").asText())) num01 = item;
    org.junit.jupiter.api.Assertions.assertNotNull(num01);
    assertEquals("DEVELOPING", num01.path("masteryLevel").asText());
    assertEquals(1, num01.path("practiceAttempts").asInt());
    assertEquals(0, num01.path("practiceCorrect").asInt());
    assertEquals(1, num01.path("practiceHintUses").asInt());
    assertEquals(1, num01.path("completedAssessments").asInt());
    assertEquals(3, num01.path("latestAssessmentCorrect").asInt());
    assertEquals(5, num01.path("latestAssessmentTotal").asInt());

    JsonNode history = json.readTree(mvc.perform(get("/api/v1/teacher/students/{id}/skills/{skill}/history",
        studentId, "NUM-01").session(session(teacherId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(practiceAttemptId, history.path("practice").get(0).path("attemptId").asLong());
    assertEquals(1, history.path("practice").get(0).path("hintCount").asInt());
    assertEquals(1, history.path("assessments").size());
    assertEquals(assessmentAttemptId, history.path("assessments").get(0).path("attempts").get(0)
        .path("attemptId").asLong());
    assertEquals(1, history.path("evidencedErrors").get(0).path("count").asInt());
    mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId))
        .andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/teacher/students/{id}/learning", studentId).session(session(otherTeacherId)))
        .andExpect(status().isForbidden());
  }

  @Test
  void evidenceBackedRecommendationCanBeReviewedIntoAStudentAssignment() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-rec-" + suffix, "Recommendation test teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-rec-" + suffix, "Recommendation test student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Recommendation test", "REC-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);
    var exercise = db.queryForMap("select e.id exercise_id,v.id version_id,le.lesson_id "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.skills s on s.id=es.skill_id "
        + "where s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' and l.status='PUBLISHED' "
        + "and exists(select 1 from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE') "
        + "order by e.id,v.version_number desc limit 1", gradeId);
    long attemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now(),now()) returning id", Long.class,
        studentId, exercise.get("exercise_id"), exercise.get("version_id"), exercise.get("lesson_id"));
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "select ?,id,'Fixture records an observed count mismatch',1 from aitutor.error_types "
        + "where code='OBJECT_SELECTION_INCOMPLETE'", attemptId);

    JsonNode groups = json.readTree(mvc.perform(get("/api/v1/teacher/classes/{id}/evidence-groups", classId)
        .session(session(teacherId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    JsonNode matchingGroup = null;
    for (JsonNode group : groups) {
      if ("OBJECT_SELECTION_INCOMPLETE".equals(group.path("errorCode").asText())) matchingGroup = group;
    }
    org.junit.jupiter.api.Assertions.assertNotNull(matchingGroup);
    assertEquals(1, matchingGroup.path("occurrences").asInt());
    assertEquals(1, matchingGroup.path("affectedStudents").asInt());
    assertEquals(studentId, matchingGroup.path("students").get(0).path("studentId").asLong());
    assertEquals(1, matchingGroup.path("students").get(0).path("occurrences").asInt());
    assertEquals(1, matchingGroup.path("students").get(0).path("attemptCount").asInt());

    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence,detected_at) "
        + "select ?,id,'Another observation in the same attempt',1,now()+interval '1 second' "
        + "from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE'", attemptId);
    JsonNode singleAttemptGroups = json.readTree(mvc.perform(get(
        "/api/v1/teacher/classes/{id}/evidence-groups", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    boolean singleAttemptGroupFound = false;
    for (JsonNode group : singleAttemptGroups) {
      if ("OBJECT_SELECTION_INCOMPLETE".equals(group.path("errorCode").asText())) {
        singleAttemptGroupFound = true;
        assertEquals(2, group.path("occurrences").asInt());
        assertEquals(1, group.path("students").get(0).path("attemptCount").asInt());
      }
    }
    assertTrue(singleAttemptGroupFound);
    JsonNode singleAttemptRefresh = json.readTree(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(0, singleAttemptRefresh.size(), "Multiple records from one Attempt are one observation source");

    long secondAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now(),now()+interval '2 seconds') returning id", Long.class,
        studentId, exercise.get("exercise_id"), exercise.get("version_id"), exercise.get("lesson_id"));
    long differentErrorTypeId = db.queryForObject("select id from aitutor.error_types "
        + "where code <> 'OBJECT_SELECTION_INCOMPLETE' order by id limit 1", Long.class);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Different error category on another attempt',1)", secondAttemptId, differentErrorTypeId);
    JsonNode differentErrorRefresh = json.readTree(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(0, differentErrorRefresh.size(), "Different errors across attempts are not one repeated error pattern");
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "select ?,id,'Observed in a separate attempt',1 from aitutor.error_types "
        + "where code='OBJECT_SELECTION_INCOMPLETE'", secondAttemptId);
    JsonNode repeatedPatternGroups = json.readTree(mvc.perform(get(
        "/api/v1/teacher/classes/{id}/evidence-groups", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    boolean repeatedPatternFound = false;
    for (JsonNode group : repeatedPatternGroups) {
      if ("OBJECT_SELECTION_INCOMPLETE".equals(group.path("errorCode").asText())) {
        repeatedPatternFound = true;
        assertEquals(3, group.path("occurrences").asInt());
        assertEquals(2, group.path("students").get(0).path("attemptCount").asInt());
      }
    }
    assertTrue(repeatedPatternFound);

    String response = mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf()))
        .andExpect(status().isOk()).andExpect(jsonPath("$[0].evidenceAttemptCount").value(2))
        .andExpect(jsonPath("$[0].masteryLevel").value("NOT_STARTED"))
        .andReturn().getResponse().getContentAsString();
    JsonNode recommendation = json.readTree(response).get(0);
    long recommendationId = recommendation.path("id").asLong();
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-rec-other-" + suffix, "Other recommendation teacher");
    String reviewBody = json.writeValueAsString(Map.of("decision", "ACCEPTED", "title", "Review test"));
    mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", recommendationId)
        .session(session(otherTeacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(reviewBody)).andExpect(status().isForbidden());
    assertEquals("PENDING", db.queryForObject("select status from aitutor.recommendations where id=?",
        String.class, recommendationId));
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assignments "
        + "where classroom_id=? and title='Review test'", Integer.class, classId));
    mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", recommendationId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(reviewBody))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACCEPTED"))
        .andExpect(jsonPath("$.assignmentId").isNumber());
    assertEquals("ACCEPTED", db.queryForObject("select status from aitutor.recommendations where id=?",
        String.class, recommendationId));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.assignment_students ast "
        + "join aitutor.assignments a on a.id=ast.assignment_id where ast.student_id=? "
        + "and a.classroom_id=? and a.title='Review test'", Integer.class, studentId, classId));

    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence,detected_at) "
        + "select ?,id,'Later observation in the second attempt',1,now()+interval '3 seconds' "
        + "from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE'", secondAttemptId);
    JsonNode modifiedRecommendation = pendingRecommendation(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString(), json);
    long modifiedId = modifiedRecommendation.path("id").asLong();
    String modifiedBody = json.writeValueAsString(Map.of("decision", "MODIFIED",
        "exerciseId", exercise.get("exercise_id"), "title", "Modified review assignment"));
    mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", modifiedId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(modifiedBody)).andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SIMILAR_ASSIGNMENT"))
        .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Review test")));
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assignments "
        + "where classroom_id=? and title='Modified review assignment'", Integer.class, classId));
    var modified = mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", modifiedId)
        .param("confirmedSimilar", "true")
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(modifiedBody)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    JsonNode modifiedResult = json.readTree(modified);
    assertEquals("MODIFIED", modifiedResult.path("status").asText());
    assertEquals(1, db.queryForObject("select count(*) from aitutor.assignments where id=? "
        + "and title='Modified review assignment'", Integer.class, modifiedResult.path("assignmentId").asLong()));
    mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", modifiedId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(modifiedBody)).andExpect(status().isBadRequest());

    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence,detected_at) "
        + "select ?,id,'Another later observation in the second attempt',1,now()+interval '4 seconds' "
        + "from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE'", secondAttemptId);
    JsonNode rejectedRecommendation = pendingRecommendation(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString(), json);
    long rejectedId = rejectedRecommendation.path("id").asLong();
    String rejectBody = "{\"decision\":\"REJECTED\"}";
    JsonNode rejected = json.readTree(mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", rejectedId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(rejectBody)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    assertEquals("REJECTED", rejected.path("status").asText());
    assertTrue(rejected.path("assignmentId").isNull());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assignments where title='Rejected review assignment'",
        Integer.class));
    mvc.perform(post("/api/v1/teacher/recommendations/{id}/review", rejectedId)
        .session(session(teacherId)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(rejectBody)).andExpect(status().isBadRequest());
  }

  @Test
  void relatedSkillRecommendationRequiresSameErrorAcrossDistinctAttemptsAndPublishedLessonGroup() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select id from aitutor.grades where grade_number=1", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-related-skill-" + suffix, "Related-skill teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-related-skill-" + suffix, "Related-skill student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Related-skill class", "REL-SKILL-" + suffix,
        gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);

    var firstSkill = db.queryForMap("select s.id skill_id,s.code skill_code,e.id exercise_id,v.id version_id "
        + "from aitutor.skills s join aitutor.exercise_skills es on es.skill_id=s.id "
        + "join aitutor.exercises e on e.id=es.exercise_id join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where s.code='NUM-01' and s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' "
        + "and v.version_number=(select max(v2.version_number) from aitutor.exercise_versions v2 where v2.exercise_id=e.id) "
        + "order by e.id limit 1", gradeId);
    var secondSkill = db.queryForMap("select s.id skill_id,s.code skill_code,e.id exercise_id,v.id version_id "
        + "from aitutor.skills s join aitutor.exercise_skills es on es.skill_id=s.id "
        + "join aitutor.exercises e on e.id=es.exercise_id join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where s.id<>? and s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' "
        + "and (select count(*) from aitutor.exercise_skills all_es where all_es.exercise_id=e.id)=1 "
        + "and v.version_number=(select max(v2.version_number) from aitutor.exercise_versions v2 where v2.exercise_id=e.id) "
        + "order by s.code,e.id limit 1", firstSkill.get("skill_id"), gradeId);
    long lessonId = db.queryForObject("select l.id from aitutor.lessons l "
        + "join aitutor.lesson_skills ls on ls.lesson_id=l.id and ls.skill_id=? "
        + "where l.status='PUBLISHED' order by l.id limit 1", Long.class, firstSkill.get("skill_id"));
    db.update("insert into aitutor.lesson_skills(lesson_id,skill_id,role) values(?,?,'SUPPORTING') "
        + "on conflict(lesson_id,skill_id) do nothing", lessonId, secondSkill.get("skill_id"));
    db.update("insert into aitutor.lesson_exercises(lesson_id,exercise_id,order_index) "
        + "select ?,?,coalesce(max(order_index),0)+1 from aitutor.lesson_exercises where lesson_id=? "
        + "on conflict(lesson_id,exercise_id) do nothing", lessonId, secondSkill.get("exercise_id"), lessonId);
    long errorTypeId = db.queryForObject("select id from aitutor.error_types where code='OBJECT_SELECTION_INCOMPLETE'",
        Long.class);
    db.update("insert into aitutor.error_type_skills(error_type_id,skill_id) values(?,?) on conflict do nothing",
        errorTypeId, secondSkill.get("skill_id"));

    long firstAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now()-interval '2 minutes',now()-interval '1 minute') returning id",
        Long.class, studentId, firstSkill.get("exercise_id"), firstSkill.get("version_id"), lessonId);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Observed incomplete object selection in first Skill',0.9)", firstAttemptId, errorTypeId);
    JsonNode oneSkillObservation = json.readTree(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(0, oneSkillObservation.size(), "One Attempt is an observation, not a repeated pattern");

    long secondAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now()-interval '30 seconds',now()-interval '10 seconds') returning id",
        Long.class, studentId, secondSkill.get("exercise_id"), secondSkill.get("version_id"), lessonId);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Observed the same error type in a related Skill',0.9)", secondAttemptId, errorTypeId);

    JsonNode relatedSkillRecommendations = json.readTree(mvc.perform(post(
        "/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    assertEquals(1, relatedSkillRecommendations.size(),
        "A published lesson's PRIMARY/SUPPORTING Skills form an explicit group for this evidence rule");
    JsonNode recommendation = relatedSkillRecommendations.get(0);
    assertEquals(2, recommendation.path("evidenceAttemptCount").asInt());
    assertEquals(secondSkill.get("skill_code").toString(), recommendation.path("skillCode").asText(),
        "The suggestion targets the Skill from the most recent contributing Attempt");
    assertTrue(recommendation.path("reason").asText().contains(firstSkill.get("skill_code").toString()));
    assertTrue(recommendation.path("reason").asText().contains(secondSkill.get("skill_code").toString()));
    assertTrue(recommendation.path("reason").asText().contains("không kết luận nguyên nhân hoặc năng lực học sinh"));
    assertEquals(0, db.queryForObject("select count(*) from aitutor.recommendations "
        + "where student_id=? and classroom_id=? and status='PENDING' and source_evidence_count<2",
        Integer.class, studentId, classId));

    long potentialStudentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-potential-pattern-" + suffix, "Potential-pattern student", gradeId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, potentialStudentId);
    long potentialAttemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now()-interval '20 seconds',now()-interval '5 seconds') returning id",
        Long.class, potentialStudentId, firstSkill.get("exercise_id"), firstSkill.get("version_id"), lessonId);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Single valid observation is potential only',0.9)", potentialAttemptId, errorTypeId);
    String otherTeacherUsername = "teacher-unrelated-group-" + suffix;
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        otherTeacherUsername, "Other grouping teacher");
    JsonNode difficultyGroups = json.readTree(mvc.perform(get(
        "/api/v1/teacher/classes/{id}/difficulty-groups", classId)
        .session(session(teacherId))).andExpect(status().isOk())
        .andReturn().getResponse().getContentAsString());
    JsonNode stableGroup = null;
    JsonNode potentialGroup = null;
    for (JsonNode group : difficultyGroups) {
      if (lessonId == group.path("lessonId").asLong()
          && "OBJECT_SELECTION_INCOMPLETE".equals(group.path("errorCode").asText())
          && "STABLE_PATTERN".equals(group.path("patternStatus").asText())) stableGroup = group;
      if (lessonId == group.path("lessonId").asLong()
          && "OBJECT_SELECTION_INCOMPLETE".equals(group.path("errorCode").asText())
          && "POTENTIAL_DIFFICULTY".equals(group.path("patternStatus").asText())) potentialGroup = group;
    }
    org.junit.jupiter.api.Assertions.assertNotNull(stableGroup);
    org.junit.jupiter.api.Assertions.assertNotNull(potentialGroup);
    assertEquals(2, stableGroup.path("skillCodes").size());
    assertEquals(1, stableGroup.path("students").size());
    assertEquals(studentId, stableGroup.path("students").get(0).path("studentId").asLong());
    assertEquals(2, stableGroup.path("students").get(0).path("attemptCount").asInt());
    assertEquals(1, potentialGroup.path("students").size());
    assertEquals(potentialStudentId, potentialGroup.path("students").get(0).path("studentId").asLong());
    assertEquals(1, potentialGroup.path("students").get(0).path("attemptCount").asInt());
    mvc.perform(get("/api/v1/teacher/classes/{id}/difficulty-groups", classId)
        .session(session(otherTeacherId))).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/teacher/classes/{id}/difficulty-groups", classId))
        .andExpect(status().isUnauthorized());

    long unrelatedStudentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-unrelated-skill-" + suffix, "Unrelated-skill student", gradeId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, unrelatedStudentId);
    var unrelatedSkill = db.queryForMap("select s.id skill_id,s.code skill_code,e.id exercise_id,v.id version_id "
        + "from aitutor.skills s join aitutor.exercise_skills es on es.skill_id=s.id "
        + "join aitutor.exercises e on e.id=es.exercise_id join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where s.id not in (?,?) and s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' "
        + "and (select count(*) from aitutor.exercise_skills all_es where all_es.exercise_id=e.id)=1 "
        + "and v.version_number=(select max(v2.version_number) from aitutor.exercise_versions v2 where v2.exercise_id=e.id) "
        + "and not exists(select 1 from aitutor.lesson_skills first_group "
        + "join aitutor.lessons grouped_lesson on grouped_lesson.id=first_group.lesson_id "
        + "join aitutor.lesson_skills other_group on other_group.lesson_id=first_group.lesson_id "
        + "where first_group.skill_id=? and other_group.skill_id=s.id and grouped_lesson.status='PUBLISHED') "
        + "order by s.code,e.id limit 1", firstSkill.get("skill_id"), secondSkill.get("skill_id"), gradeId,
        firstSkill.get("skill_id"));
    long unrelatedLessonId = db.queryForObject("select l.id from aitutor.lessons l "
        + "join aitutor.lesson_skills ls on ls.lesson_id=l.id and ls.skill_id=? "
        + "where l.status='PUBLISHED' order by l.id limit 1", Long.class, unrelatedSkill.get("skill_id"));
    db.update("insert into aitutor.error_type_skills(error_type_id,skill_id) values(?,?) on conflict do nothing",
        errorTypeId, unrelatedSkill.get("skill_id"));
    long unrelatedAttemptA = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now()-interval '2 minutes',now()-interval '1 minute') returning id",
        Long.class, unrelatedStudentId, firstSkill.get("exercise_id"), firstSkill.get("version_id"), lessonId);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Same error type on an unrelated Skill',0.9)", unrelatedAttemptA, errorTypeId);
    long unrelatedAttemptB = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?, 'PRACTICE','SUBMITTED',false,0,now()-interval '30 seconds',now()-interval '10 seconds') returning id",
        Long.class, unrelatedStudentId, unrelatedSkill.get("exercise_id"), unrelatedSkill.get("version_id"), unrelatedLessonId);
    db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "values(?,?,'Same error type on a non-grouped Skill',0.9)", unrelatedAttemptB, errorTypeId);
    mvc.perform(post("/api/v1/teacher/classes/{id}/recommendations/refresh", classId)
        .session(session(teacherId)).with(csrf())).andExpect(status().isOk());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.recommendations "
        + "where student_id=? and classroom_id=?", Integer.class, unrelatedStudentId, classId),
        "Matching Error Types from Skills without a shared published lesson do not form a group pattern");
  }

  @Test
  void teacherCanDrillDownFromEvidenceToItsAttemptWithoutReceivingAnswerData() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-evidence-detail-" + suffix, "Evidence detail teacher");
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-evidence-other-" + suffix, "Other evidence teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-evidence-detail-" + suffix, "Evidence detail student", gradeId);
    long unlinkedStudentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-evidence-unlinked-" + suffix, "Unlinked evidence student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Evidence detail class", "EVIDENCE-" + suffix,
        gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);

    var exercise = db.queryForMap("select e.id exercise_id,e.code exercise_code,e.title exercise_title,"
        + "v.id version_id,v.version_number,es.skill_id,s.code skill_code "
        + "from aitutor.exercises e join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.skills s on s.id=es.skill_id "
        + "where s.grade_id=? and s.review_status='APPROVED' and e.status='APPROVED' "
        + "order by e.id,v.version_number desc limit 1", gradeId);
    long attemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,"
        + "context,status,is_correct,answer_data,attempt_number,started_at,submitted_at) "
        + "values(?,?,?,'PRACTICE','SUBMITTED',false,'{\"studentResponse\":\"private response\"}'::jsonb,2,"
        + "now()-interval '2 minutes',now()-interval '1 minute') returning id", Long.class,
        studentId, exercise.get("exercise_id"), exercise.get("version_id"));
    long evidenceId = db.queryForObject("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence) "
        + "select ?,id,'Observed incomplete object selection',0.9 from aitutor.error_types "
        + "where code='OBJECT_SELECTION_INCOMPLETE' returning id", Long.class, attemptId);

    String path = "/api/v1/teacher/classes/{classroomId}/evidence-groups/{skillCode}/{errorCode}/students/{studentId}/occurrences";
    mvc.perform(get(path, classId, exercise.get("skill_code"), "OBJECT_SELECTION_INCOMPLETE", studentId)
        .session(session(teacherId))).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].evidenceId").value(evidenceId))
        .andExpect(jsonPath("$[0].attemptId").value(attemptId))
        .andExpect(jsonPath("$[0].skillCode").value(exercise.get("skill_code")))
        .andExpect(jsonPath("$[0].errorCode").value("OBJECT_SELECTION_INCOMPLETE"))
        .andExpect(jsonPath("$[0].description").value("Observed incomplete object selection"))
        .andExpect(jsonPath("$[0].exerciseCode").value(exercise.get("exercise_code")))
        .andExpect(jsonPath("$[0].exerciseVersion").value(exercise.get("version_number")))
        .andExpect(jsonPath("$[0].context").value("PRACTICE"))
        .andExpect(jsonPath("$[0].attemptNumber").value(2))
        .andExpect(jsonPath("$[0].answerData").doesNotExist())
        .andExpect(jsonPath("$[0].answerKey").doesNotExist());
    mvc.perform(get(path, classId, exercise.get("skill_code"), "OBJECT_SELECTION_INCOMPLETE", studentId)
        .session(session(otherTeacherId))).andExpect(status().isForbidden());
    mvc.perform(get(path, classId, exercise.get("skill_code"), "OBJECT_SELECTION_INCOMPLETE", unlinkedStudentId)
        .session(session(teacherId))).andExpect(status().isForbidden());
    mvc.perform(get(path, classId, exercise.get("skill_code"), "OBJECT_SELECTION_INCOMPLETE", studentId))
        .andExpect(status().isUnauthorized());
  }

  private JsonNode pendingRecommendation(String response, ObjectMapper mapper) throws Exception {
    for (JsonNode recommendation : mapper.readTree(response)) {
      if ("PENDING".equals(recommendation.path("status").asText())) return recommendation;
    }
    throw new AssertionError("Expected a pending recommendation backed by new evidence");
  }

  private MockHttpSession session(long userId) {
    var session = new MockHttpSession();
    session.setAttribute("userId", userId);
    return session;
  }

  @Test
  void skillMasteryCountsEveryStudentOncePerSkillAndStaysInsideTheClass() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class, "teacher-skills-" + suffix, "Skills teacher");
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class, "teacher-skills-other-" + suffix, "Other teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, "student-skills-" + suffix, "Skills student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Skills test", "SKILLS-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);

    mvc.perform(get("/api/v1/teacher/classes/{id}/skill-mastery", classId).session(session(teacherId)))
        .andExpect(status().isOk()).andExpect(jsonPath("$[0].totalStudents").value(1))
        .andExpect(jsonPath("$[0].notStarted").value(1)).andExpect(jsonPath("$[0].mastered").value(0));
    mvc.perform(get("/api/v1/teacher/classes/{id}/skill-mastery", classId).session(session(otherTeacherId)))
        .andExpect(status().isForbidden());
  }
}
