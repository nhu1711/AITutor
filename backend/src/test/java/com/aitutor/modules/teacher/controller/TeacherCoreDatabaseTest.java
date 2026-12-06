package com.aitutor.modules.teacher.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.aitutor.testsupport.DatabaseUserFixtures;
import jakarta.transaction.Transactional;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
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
class TeacherCoreDatabaseTest {
  @Autowired MockMvc mvc;
  @Autowired JdbcTemplate db;
  @Autowired ObjectMapper json;

  private long teacherFixtureId;
  private long studentFixtureId;

  @BeforeEach
  void createUserFixtures() {
    teacherFixtureId = DatabaseUserFixtures.approvedTeacher(db);
    studentFixtureId = DatabaseUserFixtures.activeStudent(db);
  }

  private MockHttpSession session(long id) {
    var session = new MockHttpSession();
    session.setAttribute("userId", id);
    return session;
  }

  private long teacherId() {
    return teacherFixtureId;
  }

  private long studentId() {
    return studentFixtureId;
  }

  @Test
  void teacherOwnershipCsrfAndStudentRoleAreEnforced() throws Exception {
    mvc.perform(get("/api/v1/teacher/classes"))
        .andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/teacher/classes").session(session(studentId())))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/classes").session(session(teacherId()))
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"name\":\"1A\",\"gradeId\":1}"))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/teacher/classes/999999/students").session(session(teacherId())))
        .andExpect(status().isForbidden());
  }

  @Test
  void createsClassRosterPracticeAndAssessmentInPostgres() throws Exception {
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class,
        studentId());
    String body = json.writeValueAsString(Map.of("name", "Teacher Core DB Test",
        "gradeId", gradeId, "schoolYear", "2026-2027"));
    JsonNode classroom = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(body)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    long classId = classroom.path("id").asLong();
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, studentId());
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());
    mvc.perform(get("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacherId()))).andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(1)));
    var content = json.readTree(mvc.perform(get("/api/v1/teacher/classes/{id}/content", classId)
        .session(session(teacherId()))).andExpect(status().isOk()).andReturn()
        .getResponse().getContentAsString());
    var curriculum = json.readTree(mvc.perform(get("/api/v1/teacher/classes/{id}/curriculum", classId)
        .session(session(teacherId()))).andExpect(status().isOk()).andReturn()
        .getResponse().getContentAsString());
    String expectedLessonCode = db.queryForObject("select l.code from aitutor.lessons l "
        + "join aitutor.topics t on t.id=l.topic_id where t.grade_id=? and t.status='PUBLISHED' "
        + "and l.status='PUBLISHED' order by t.order_index,l.order_index,l.id limit 1",
        String.class, gradeId);
    String expectedLessonTitle = db.queryForObject("select l.title from aitutor.lessons l "
        + "join aitutor.topics t on t.id=l.topic_id where l.code=?", String.class, expectedLessonCode);
    assertTrue(java.util.stream.StreamSupport.stream(curriculum.spliterator(), false)
        .anyMatch(lesson -> expectedLessonCode.equals(lesson.path("code").asText())
            && expectedLessonTitle.equals(lesson.path("title").asText())));
    var expectedContent = db.queryForMap("select l.id,l.code,l.title from aitutor.lessons l "
        + "join aitutor.topics t on t.id=l.topic_id where t.grade_id=? and t.status='PUBLISHED' "
        + "and l.status='PUBLISHED' order by t.order_index,l.order_index,l.id limit 1", gradeId);
    assertTrue(java.util.stream.StreamSupport.stream(content.spliterator(), false)
        .anyMatch(item -> "LESSON".equals(item.path("kind").asText())
            && ((Number) expectedContent.get("id")).longValue() == item.path("id").asLong()
            && expectedContent.get("code").equals(item.path("code").asText())
            && expectedContent.get("title").equals(item.path("title").asText())));

    long exerciseId = db.queryForObject("select e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id where s.grade_id=? "
        + "and e.status='APPROVED' and exists (select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id "
        + "and l.status='PUBLISHED') limit 1", Long.class, gradeId);
    String practice = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Teacher practice DB test", "kind", "PRACTICE",
        "contentIds", List.of(exerciseId), "studentIds", List.of(studentId())));
    JsonNode created = json.readTree(mvc.perform(post("/api/v1/teacher/assignments")
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(practice)).andExpect(status().isCreated())
        .andReturn().getResponse().getContentAsString());
    long assignmentId = created.path("id").asLong();
    Integer count = db.queryForObject("select count(*) from aitutor.assignment_items "
        + "where assignment_id=? and exercise_id=?", Integer.class, assignmentId, exerciseId);
    org.junit.jupiter.api.Assertions.assertEquals(1, count);
    mvc.perform(get("/api/v1/learning/assignments").session(session(studentId())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[?(@.id == " + assignmentId + ")]").isNotEmpty());

    long assessmentId = db.queryForObject("select id from aitutor.assessments "
        + "where code='assessment-num-01-a'", Long.class);
    String assessment = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Teacher assessment DB test", "kind", "ASSESSMENT",
        "contentIds", List.of(assessmentId), "studentIds", List.of(studentId()),
        "availableFrom", Instant.now().plusSeconds(3600).toString(),
        "dueAt", Instant.now().plusSeconds(7200).toString()));
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacherId()))
        .with(csrf()).contentType(MediaType.APPLICATION_JSON).content(assessment))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.kind").value("ASSESSMENT"));
    mvc.perform(get("/api/v1/teacher/classes/{id}/assignments", classId)
        .session(session(teacherId()))).andExpect(status().isOk())
        .andExpect(jsonPath("$", hasSize(2)));
  }

  @Test
  void classCanBeUpdatedAndStudentRemovedWithoutDeletingLearningHistory() throws Exception {
    long teacher = teacherId();
    long student = studentId();
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?", String.class, student);
    JsonNode createdClass = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "History preservation test", "gradeId", gradeId))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    long classId = createdClass.path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());

    var exercise = db.queryForMap("select e.id,v.id version_id,le.lesson_id from aitutor.exercises e "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id join aitutor.lessons l on l.id=le.lesson_id "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id join aitutor.skills s on s.id=es.skill_id "
        + "where s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' limit 1", gradeId);
    long assignmentId = json.readTree(mvc.perform(post("/api/v1/teacher/assignments")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("classroomId", classId, "title", "History assignment",
            "kind", "PRACTICE", "contentIds", List.of(exercise.get("id")),
            "studentIds", List.of(student)))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
        .path("id").asLong();
    long attemptId = db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,"
        + "lesson_id,assignment_id,context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?,?,'PRACTICE','SUBMITTED',true,1,now()-interval '1 minute',now()) returning id",
        Long.class, student, exercise.get("id"), exercise.get("version_id"),
        exercise.get("lesson_id"), assignmentId);

    mvc.perform(put("/api/v1/teacher/classes/{id}", classId).session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"name\":\"Updated history class\",\"schoolYear\":\"2026-2027\"}"))
        .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Updated history class"));
    mvc.perform(delete("/api/v1/teacher/classes/{classId}/students/{studentId}", classId, student)
        .session(session(teacher)).with(csrf())).andExpect(status().isBadRequest());
    assertEquals(1, db.queryForObject("select count(*) from aitutor.attempts where id=?", Integer.class, attemptId));

    db.update("update aitutor.assignment_students set status='COMPLETED',completed_at=now() "
        + "where assignment_id=? and student_id=?", assignmentId, student);
    mvc.perform(delete("/api/v1/teacher/classes/{classId}/students/{studentId}", classId, student)
        .session(session(teacher)).with(csrf())).andExpect(status().isNoContent());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.classroom_students "
        + "where classroom_id=? and student_id=?", Integer.class, classId, student));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.attempts where id=? "
        + "and assignment_id=? and student_id=?", Integer.class, attemptId, assignmentId, student));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.assignment_students "
        + "where assignment_id=? and student_id=? and status='COMPLETED'", Integer.class, assignmentId, student));
  }
}
