package com.aitutor.modules.teacher.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.aitutor.testsupport.DatabaseUserFixtures;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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
class AssignmentFlowDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  private MockHttpSession session(long userId) {
    var result = new MockHttpSession();
    result.setAttribute("userId", userId);
    return result;
  }

  private JsonNode create(String path, long userId, Object body) throws Exception {
    return json.readTree(mvc.perform(post(path).session(session(userId)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
  }

  private JsonNode postAction(String path, long userId) throws Exception {
    return json.readTree(mvc.perform(post(path).session(session(userId)).with(csrf()))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
  }

  private long teacherId() {
    return DatabaseUserFixtures.approvedTeacher(db);
  }

  private long studentId() {
    return DatabaseUserFixtures.activeStudent(db);
  }

  private long enrolledClass(long teacher, long student) throws Exception {
    long grade = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class, student);
    long classId = create("/api/v1/teacher/classes", teacher,
        Map.of("name", "Assignment Flow DB Test", "gradeId", grade)).path("id").asLong();
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, student);
    create("/api/v1/teacher/classes/" + classId + "/students", teacher,
        Map.of("username", username));
    return classId;
  }

  private String answer(JsonNode question) throws Exception {
    String type = question.path("type").asText();
    if ("MULTIPLE_CHOICE".equals(type)) return json.writeValueAsString(Map.of(
        "type", type, "optionId", question.path("options").get(0).path("id").asText()));
    if ("TAP_TO_COUNT".equals(type)) return json.writeValueAsString(Map.of(
        "type", type, "optionId", question.path("options").get(0).path("id").asText(),
        "objectIds", List.of()));
    if ("DRAG_DROP".equals(type)) return json.writeValueAsString(Map.of(
        "type", type, "itemIds", List.of()));
    throw new IllegalArgumentException("Unsupported test question");
  }

  @Test
  void practiceAttemptIsOwnedLinkedAndCompleted() throws Exception {
    long teacher = teacherId(), student = studentId();
    long classId = enrolledClass(teacher, student);
    var exercise = db.queryForMap("select e.id,v.question_data->>'id' public_id,"
        + "v.question_data::text question from aitutor.exercises e "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id and v.version_number="
        + "(select max(version_number) from aitutor.exercise_versions where exercise_id=e.id) "
        + "where l.code='L-NUM-COUNT' and e.status='APPROVED' "
        + "and v.question_data->>'type'='MULTIPLE_CHOICE' "
        + "and exists (select 1 from aitutor.exercise_hints h where h.exercise_version_id=v.id) "
        + "limit 1");
    long exerciseId = ((Number) exercise.get("id")).longValue();
    long assignmentId = create("/api/v1/teacher/assignments", teacher,
        Map.of("classroomId", classId, "title", "Practice flow DB test", "kind", "PRACTICE",
            "contentIds", List.of(exerciseId), "studentIds", List.of(student)))
        .path("id").asLong();
    long grade = db.queryForObject("select grade_id from aitutor.users where id=?",
        Long.class, student);
    long otherStudent = db.queryForObject("insert into aitutor.users(username,email,full_name,"
        + "role,status,grade_id,email_verified_at) values "
        + "('assignment-test-other','assignment-test-other@example.invalid','Test Student',"
        + "'STUDENT','ACTIVE',?,now()) returning id", Long.class, grade);
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(otherStudent)).with(csrf()))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(teacher)).with(csrf()))
        .andExpect(status().isForbidden());
    var futureBody = Map.of("classroomId", classId, "title", "Future practice DB test",
        "kind", "PRACTICE", "contentIds", List.of(exerciseId),
        "studentIds", List.of(student),
        "availableFrom", Instant.now().plusSeconds(3600).toString(),
        "dueAt", Instant.now().plusSeconds(7200).toString());
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(futureBody)))
        .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("SIMILAR_ASSIGNMENT"));
    long futureAssignment = create("/api/v1/teacher/assignments?confirmedSimilar=true",
        teacher, futureBody).path("id").asLong();
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        futureAssignment, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isBadRequest());
    JsonNode opened = postAction("/api/v1/learning/assignments/" + assignmentId
        + "/practice/exercises/" + exercise.get("public_id") + "/runs", student);
    String attemptId = opened.path("run").path("id").asText();
    long numericAttempt = Long.parseLong(attemptId.substring("attempt-".length()));
    assertEquals(assignmentId, db.queryForObject("select assignment_id from aitutor.attempts "
        + "where id=?", Long.class, numericAttempt));
    postAction("/api/v1/learning/practice/runs/" + attemptId + "/hints/next", student);
    assertEquals(1, db.queryForObject("select count(*) from aitutor.hint_usages "
        + "where attempt_id=?", Integer.class, numericAttempt));
    String submittedAnswer = answer(json.readTree(String.valueOf(exercise.get("question"))));
    db.update("update aitutor.assignments set due_at=now()-interval '1 second' where id=?", assignmentId);
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/hints/next", attemptId)
        .session(session(student)).with(csrf())).andExpect(status().isBadRequest());
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/submit", attemptId)
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(submittedAnswer))
        .andExpect(status().isBadRequest());
    assertEquals("IN_PROGRESS", db.queryForObject("select status from aitutor.attempts where id=?",
        String.class, numericAttempt));
    db.update("update aitutor.assignments set status='CLOSED' where id=?", assignmentId);
    mvc.perform(get("/api/v1/learning/assignments/{id}/exercises", assignmentId)
        .session(session(student))).andExpect(status().isBadRequest());
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isBadRequest());
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/submit", attemptId)
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(submittedAnswer))
        .andExpect(status().isBadRequest());
    assertEquals("IN_PROGRESS", db.queryForObject("select status from aitutor.attempts where id=?",
        String.class, numericAttempt));
    db.update("update aitutor.assignments set due_at=now()+interval '1 hour' where id=?", assignmentId);
    JsonNode exercisesAfterClose = json.readTree(mvc.perform(get(
        "/api/v1/learning/assignments/{id}/exercises", assignmentId).session(session(student)))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    assertEquals(attemptId, exercisesAfterClose.get(0).path("activeRunId").asText());
    JsonNode resumed = json.readTree(mvc.perform(post(
        "/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    assertEquals(attemptId, resumed.path("run").path("id").asText());
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/submit", attemptId)
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(submittedAnswer))
        .andExpect(status().isOk());
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/submit", attemptId)
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(submittedAnswer))
        .andExpect(status().isOk());
    assertEquals(1, db.queryForObject("select count(*) from aitutor.attempts where assignment_id=? "
        + "and student_id=? and exercise_id=?", Integer.class, assignmentId, student, exerciseId));
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isBadRequest());
    assertEquals(1, db.queryForObject("select count(*) from aitutor.hint_usages where attempt_id=?",
        Integer.class, numericAttempt));
    assertEquals("COMPLETED", db.queryForObject("select status from aitutor.assignment_students "
        + "where assignment_id=? and student_id=?", String.class, assignmentId, student));
    mvc.perform(get("/api/v1/learning/assignments/{id}", assignmentId)
        .session(session(student))).andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("COMPLETED"));
    mvc.perform(get("/api/v1/teacher/assignments/{id}/students", assignmentId)
        .session(session(teacher))).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].status").value("COMPLETED"))
        .andExpect(jsonPath("$[0].attemptCount").value(1));
  }

  @Test
  void teacherCreatedAssessmentPinsVersionsAndUpdatesMastery() throws Exception {
    long teacher = teacherId(), student = studentId();
    long classId = enrolledClass(teacher, student);
    var exerciseIds = db.queryForList("select distinct e.id from aitutor.exercises e "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "where l.code='L-NUM-COUNT' and e.status='APPROVED' and s.code='NUM-01' "
        + "and v.question_data->>'type' in ('MULTIPLE_CHOICE','TAP_TO_COUNT','DRAG_DROP') "
        + "order by e.id limit 5", Long.class);
    assertEquals(5, exerciseIds.size());
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class,
        student);
    long outsideStudent = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "assessment-outside-" + java.util.UUID.randomUUID().toString().replace("-", ""),
        "Unlinked assessment recipient", gradeId);
    String invalidRecipientTitle = "Assessment outside classroom DB test";
    mvc.perform(post("/api/v1/teacher/assessments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of(
            "classroomId", classId, "title", invalidRecipientTitle,
            "exerciseIds", exerciseIds, "studentIds", List.of(outsideStudent),
            "dueAt", Instant.now().plusSeconds(3600).toString()))))
        .andExpect(status().isForbidden());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assessments "
        + "where created_by_teacher_id=? and title=?", Integer.class, teacher, invalidRecipientTitle));
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assignments "
        + "where classroom_id=? and title=?", Integer.class, classId, invalidRecipientTitle));
    long assignmentId = create("/api/v1/teacher/assessments", teacher,
        Map.of("classroomId", classId, "title", "Assessment flow DB test",
            "exerciseIds", exerciseIds, "studentIds", List.of(student),
            "dueAt", Instant.now().plusSeconds(3600).toString()))
        .path("id").asLong();
    Integer ownerCount = db.queryForObject("select count(*) from aitutor.assessments a "
        + "join aitutor.assignment_items i on i.assessment_id=a.id "
        + "where i.assignment_id=? and a.created_by_teacher_id=?", Integer.class,
        assignmentId, teacher);
    assertEquals(1, ownerCount);
    long futureAssignmentId = create("/api/v1/teacher/assessments?confirmedSimilar=true", teacher,
        Map.of("classroomId", classId, "title", "Future assessment DB test",
            "exerciseIds", exerciseIds, "studentIds", List.of(student),
            "availableFrom", Instant.now().plusSeconds(3600).toString(),
            "dueAt", Instant.now().plusSeconds(7200).toString()))
        .path("id").asLong();
    mvc.perform(post("/api/v1/learning/assignments/{id}/assessment/sessions", futureAssignmentId)
        .session(session(student)).with(csrf()))
        .andExpect(status().isBadRequest());
    long expiredAssignmentId = create("/api/v1/teacher/assessments?confirmedSimilar=true", teacher,
        Map.of("classroomId", classId, "title", "Expired assessment DB test",
            "exerciseIds", exerciseIds, "studentIds", List.of(student),
            "dueAt", Instant.now().plusSeconds(3600).toString()))
        .path("id").asLong();
    db.update("update aitutor.assignments set due_at=now()-interval '1 second' where id=?",
        expiredAssignmentId);
    mvc.perform(post("/api/v1/learning/assignments/{id}/assessment/sessions", expiredAssignmentId)
        .session(session(student)).with(csrf()))
        .andExpect(status().isBadRequest());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assessment_sessions "
        + "where assignment_id=?", Integer.class, expiredAssignmentId));
    assertEquals("ASSIGNED", db.queryForObject("select status from aitutor.assignment_students "
        + "where assignment_id=? and student_id=?", String.class, expiredAssignmentId, student));
    JsonNode started = postAction("/api/v1/learning/assignments/" + assignmentId
        + "/assessment/sessions", student);
    String sessionId = started.path("id").asText();
    long numericSession = Long.parseLong(sessionId.substring("session-".length()));
    assertEquals(5, started.path("exercises").size());
    assertTrue(!started.toString().contains("answer_key"));
    var pinnedQuestion = db.queryForMap("select exercise_id,exercise_version_id "
        + "from aitutor.assessment_session_questions where session_id=? order by order_index limit 1",
        numericSession);
    long pinnedExerciseId = ((Number) pinnedQuestion.get("exercise_id")).longValue();
    long pinnedVersionId = ((Number) pinnedQuestion.get("exercise_version_id")).longValue();
    db.update("insert into aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) "
        + "select exercise_id,version_number+1,question_data||jsonb_build_object('testRevision',true),"
        + "answer_key,grading_rule from aitutor.exercise_versions where id=?", pinnedVersionId);
    long newCurrentVersionId = db.queryForObject("select max(id) from aitutor.exercise_versions "
        + "where exercise_id=?", Long.class, pinnedExerciseId);
    assertTrue(newCurrentVersionId != pinnedVersionId);
    assertEquals(pinnedVersionId, db.queryForObject("select exercise_version_id "
        + "from aitutor.assessment_session_questions where session_id=? and exercise_id=?",
        Long.class, numericSession, pinnedExerciseId));
    db.update("update aitutor.assignments set status='CLOSED' where id=?", assignmentId);
    JsonNode resumed = postAction("/api/v1/learning/assignments/" + assignmentId
        + "/assessment/sessions", student);
    assertEquals(sessionId, resumed.path("id").asText());
    for (JsonNode question : started.path("exercises")) {
      String publicId = question.path("id").asText();
      JsonNode attempt = postAction("/api/v1/learning/assessment-sessions/" + sessionId
          + "/exercises/" + publicId + "/attempts", student);
      mvc.perform(post("/api/v1/learning/assessment-attempts/{id}/submit",
          attempt.path("id").asText()).session(session(student)).with(csrf())
          .contentType(MediaType.APPLICATION_JSON).content(answer(question)))
          .andExpect(status().isOk());
    }
    postAction("/api/v1/learning/assessment-sessions/" + sessionId + "/complete", student);
    assertEquals(0, db.queryForObject("select count(*) from aitutor.attempts a "
        + "join aitutor.assessment_session_questions q on q.session_id=a.assessment_session_id "
        + "and q.exercise_id=a.exercise_id where q.session_id=? "
        + "and a.exercise_version_id<>q.exercise_version_id", Integer.class, numericSession));
    postAction("/api/v1/learning/assessment-sessions/" + sessionId + "/complete", student);
    assertEquals("COMPLETED", db.queryForObject("select status from aitutor.assignment_students "
        + "where assignment_id=? and student_id=?", String.class, assignmentId, student));
    assertEquals(5, db.queryForObject("select count(*) from aitutor.attempts "
        + "where assessment_session_id=? and assignment_id=?", Integer.class,
        numericSession, assignmentId));
    assertEquals(5, db.queryForObject("select count(*) from aitutor.assessment_session_questions "
        + "where session_id=?", Integer.class, numericSession));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.mastery "
        + "where student_id=? and skill_id=(select id from aitutor.skills where code='NUM-01')",
        Integer.class, student));
    mvc.perform(get("/api/v1/teacher/assignments/{id}/students", assignmentId)
        .session(session(teacher))).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].status").value("COMPLETED"))
        .andExpect(jsonPath("$[0].attemptCount").value(5));
  }
}
