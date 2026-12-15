package com.aitutor.modules.teacher.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.hasItem;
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
  void teacherPreviewReturnsEverySupportedLearningMaterialComponentFromPostgres() throws Exception {
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class, studentId());
    String suffix = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "UC11 media preview fixture", "UC11-" + suffix,
        gradeId, teacherId());
    long lessonId = db.queryForObject("select l.id from aitutor.lessons l "
        + "join aitutor.topics t on t.id=l.topic_id where t.grade_id=? and t.status='PUBLISHED' "
        + "and l.status='PUBLISHED' order by l.id limit 1", Long.class, gradeId);
    long materialId = db.queryForObject("insert into aitutor.learning_materials(code,title,material_type,description,status) "
        + "values(?,?,'MULTIMEDIA',?,'APPROVED') returning id", Long.class,
        "MAT-UC11-" + suffix, "UC11 media preview fixture", "Integration fixture for approved media types");
    db.update("insert into aitutor.lesson_materials(lesson_id,material_id,order_index) values(?,?,?)",
        lessonId, materialId, 1);
    db.update("insert into aitutor.material_components(material_id,component_type,order_index,content) "
        + "values(?,'TEXT',1,?::jsonb)", materialId, "{\"text\":\"A real text component\"}");
    long imageId = media("/images/learning-bg.webp", "image/webp", "Learning illustration", null);
    long videoId = media("https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        "video/mp4", "Sample learning video", null);
    long audioId = media("https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3",
        "audio/mpeg", "Sample narration", "Sample narration audio");
    long ttsId = media("/__audit-uc11__/tts.wav", "audio/wav", null, "This is a spoken TTS fixture.");
    long interactiveId = media("https://apps.mathlearningcenter.org/number-line/", "text/html", null, null);
    db.update("insert into aitutor.material_components(material_id,component_type,order_index,media_resource_id) "
        + "values(?,'IMAGE',2,?),(?,'VIDEO',3,?),(?,'AUDIO',4,?),(?,'TTS',5,?),(?,'INTERACTIVE',6,?)",
        materialId, imageId, materialId, videoId, materialId, audioId, materialId, ttsId,
        materialId, interactiveId);

    String body = mvc.perform(get("/api/v1/teacher/classes/{classId}/materials/{materialId}/preview",
        classId, materialId).session(session(teacherId())))
        .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(materialId))
        .andExpect(jsonPath("$.components").isArray()).andReturn().getResponse().getContentAsString();
    JsonNode preview = json.readTree(body);
    Map<String, JsonNode> components = new java.util.HashMap<>();
    for (JsonNode component : preview.path("components")) {
      components.put(component.path("componentType").asText(), component);
    }
    assertEquals(6, components.size());
    assertEquals("A real text component", components.get("TEXT").path("text").asText());
    assertEquals("/images/learning-bg.webp", components.get("IMAGE").path("storageUrl").asText());
    assertEquals("image/webp", db.queryForObject(
        "select mime_type from aitutor.media_resources where id=?", String.class, imageId));
    assertEquals("https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        components.get("VIDEO").path("storageUrl").asText());
    assertEquals("https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3",
        components.get("AUDIO").path("storageUrl").asText());
    assertEquals("/__audit-uc11__/tts.wav", components.get("TTS").path("storageUrl").asText());
    assertEquals("This is a spoken TTS fixture.", components.get("TTS").path("transcript").asText());
    assertEquals("https://apps.mathlearningcenter.org/number-line/",
        components.get("INTERACTIVE").path("storageUrl").asText());
    mvc.perform(get("/api/v1/teacher/classes/{classId}/materials/{materialId}/preview",
        classId, materialId).session(session(studentId())))
        .andExpect(status().isForbidden());
  }

  private long media(String url, String mimeType, String altText, String transcript) {
    return db.queryForObject("insert into aitutor.media_resources(storage_url,mime_type,alt_text,transcript) "
        + "values(?,?,?,?) returning id", Long.class, url, mimeType, altText, transcript);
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

    String suffix = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long otherTeacher = db.queryForObject("insert into aitutor.users(username,full_name,role,status,"
        + "email_verified_at,teacher_approval_status) values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id",
        Long.class, "teacher-owner-" + suffix, "Other Teacher");
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class,
        studentId());
    long foreignClass = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Foreign owned class", "OWN-" + suffix,
        gradeId, otherTeacher);

    mvc.perform(get("/api/v1/teacher/classes/{id}/students", foreignClass)
        .session(session(teacherId()))).andExpect(status().isForbidden());
    mvc.perform(put("/api/v1/teacher/classes/{id}", foreignClass).session(session(teacherId()))
        .with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content("{\"name\":\"Hijacked class\"}"))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", foreignClass)
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", db.queryForObject(
            "select username from aitutor.users where id=?", String.class, studentId())))))
        .andExpect(status().isForbidden());
    mvc.perform(delete("/api/v1/teacher/classes/{classId}/students/{studentId}",
        foreignClass, studentId()).session(session(teacherId())).with(csrf()))
        .andExpect(status().isForbidden());
    assertEquals("Foreign owned class", db.queryForObject(
        "select name from aitutor.classrooms where id=?", String.class, foreignClass));
    assertEquals(0, db.queryForObject("select count(*) from aitutor.classroom_students "
        + "where classroom_id=?", Integer.class, foreignClass));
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

    long materialId = db.queryForObject("select m.id from aitutor.learning_materials m "
        + "join aitutor.lesson_materials lm on lm.material_id=m.id "
        + "join aitutor.lessons l on l.id=lm.lesson_id "
        + "join aitutor.topics t on t.id=l.topic_id "
        + "where m.status='APPROVED' and l.status='PUBLISHED' and t.grade_id=? "
        + "order by m.id limit 1", Long.class, gradeId);
    mvc.perform(get("/api/v1/teacher/classes/{classId}/materials/{materialId}/preview",
        classId, materialId).session(session(teacherId())))
        .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(materialId))
        .andExpect(jsonPath("$.components").isArray());
    mvc.perform(get("/api/v1/teacher/classes/{classId}/materials/{materialId}/preview",
        classId, materialId).session(session(studentId())))
        .andExpect(status().isForbidden());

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
  void rejectsPastDueAssignmentBeforeWritingToPostgres() throws Exception {
    long student = studentId();
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?",
        Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, student);
    long classId = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "Past deadline DB test", "gradeId", gradeId))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
        .path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());

    long exerciseId = db.queryForObject("select e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id join aitutor.lesson_exercises le "
        + "on le.exercise_id=e.id join aitutor.lessons l on l.id=le.lesson_id "
        + "where s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "order by e.id limit 1", Long.class, gradeId);
    String request = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Past deadline must not persist", "kind", "PRACTICE",
        "contentIds", List.of(exerciseId), "studentIds", List.of(student),
        "dueAt", Instant.now().minusSeconds(60).toString()));

    mvc.perform(post("/api/v1/teacher/assignments?confirmedSimilar=true")
        .session(session(teacherId())).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(request)).andExpect(status().isBadRequest());

    assertEquals(0, db.queryForObject("select count(*) from aitutor.assignments "
        + "where classroom_id=? and title='Past deadline must not persist'", Integer.class, classId));
  }

  @Test
  void warnsBeforeExactDuplicateAndAllowsExplicitConfirmationWithoutExtraWrites() throws Exception {
    long teacher = teacherId();
    long student = studentId();
    long grade = db.queryForObject("select grade_id from aitutor.users where id=?",
        Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, student);
    long classId = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "BR19 test", "gradeId", grade))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
        .path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());
    long exercise = db.queryForObject("select e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id where s.grade_id=? "
        + "and e.status='APPROVED' and exists (select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id "
        + "and l.status='PUBLISHED') order by e.id limit 1", Long.class, grade);
    String practice = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "BR19 practice", "kind", "PRACTICE",
        "contentIds", List.of(exercise), "studentIds", List.of(student)));
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(practice))
        .andExpect(status().isCreated());
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(practice))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SIMILAR_ASSIGNMENT"));
    assertEquals(1, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));
    mvc.perform(post("/api/v1/teacher/assignments").param("confirmedSimilar", "true")
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(practice)).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/assignments").param("confirmedSimilar", "true")
        .session(session(teacher)).contentType(MediaType.APPLICATION_JSON)
        .content(practice)).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/assignments").param("confirmedSimilar", "true")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(practice)).andExpect(status().isCreated());
    assertEquals(2, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));

    long assessment = db.queryForObject("select id from aitutor.assessments "
        + "where code='assessment-num-01-a'", Long.class);
    String assessmentBody = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "BR19 assessment", "kind", "ASSESSMENT",
        "contentIds", List.of(assessment), "studentIds", List.of(student),
        "dueAt", Instant.now().plusSeconds(7200).toString()));
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(assessmentBody))
        .andExpect(status().isCreated());
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(assessmentBody))
        .andExpect(status().isConflict());
    assertEquals(3, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));
    mvc.perform(post("/api/v1/teacher/assignments").param("confirmedSimilar", "true")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(assessmentBody)).andExpect(status().isCreated());
    assertEquals(4, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));

    List<Long> questions = db.queryForList("select exercise_id from aitutor.assessment_exercises "
        + "where assessment_id=? order by order_index", Long.class, assessment);
    assertTrue(questions.size() >= 5);
    String builder = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "BR19 new assessment", "exerciseIds", questions.subList(0, 5),
        "studentIds", List.of(student), "dueAt", Instant.now().plusSeconds(7200).toString()));
    mvc.perform(post("/api/v1/teacher/assessments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(builder))
        .andExpect(status().isConflict());
    assertEquals(0, db.queryForObject("select count(*) from aitutor.assessments "
        + "where title='BR19 new assessment'", Integer.class));
    mvc.perform(post("/api/v1/teacher/assessments").param("confirmedSimilar", "true")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(builder)).andExpect(status().isCreated());
  }

  @Test
  void warnsForSharedSkillAndAppliesSevenDayOrActiveRule() throws Exception {
    long teacher = teacherId();
    long student = studentId();
    long grade = db.queryForObject("select grade_id from aitutor.users where id=?",
        Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, student);
    long classId = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "BR19 skill test", "gradeId", grade))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
        .path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());
    var exercises = db.queryForList("select distinct e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id where s.code='NUM-01' "
        + "and e.status='APPROVED' and exists (select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id "
        + "and l.status='PUBLISHED') order by e.id limit 2", Long.class);
    assertEquals(2, exercises.size());
    long firstExercise = exercises.get(0);
    long secondExercise = exercises.get(1);
    String first = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Original NUM01", "kind", "PRACTICE",
        "contentIds", List.of(firstExercise), "studentIds", List.of(student)));
    String sameSkill = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Another NUM01", "kind", "PRACTICE",
        "contentIds", List.of(secondExercise), "studentIds", List.of(student)));
    long originalId = json.readTree(mvc.perform(post("/api/v1/teacher/assignments")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(first)).andExpect(status().isCreated()).andReturn().getResponse()
        .getContentAsString()).path("id").asLong();
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameSkill))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Original NUM01")))
        .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("trùng kỹ năng")));

    db.update("update aitutor.assignments set assigned_at=now()-interval '6 days' where id=?", originalId);
    db.update("update aitutor.assignment_students set status='COMPLETED',completed_at=now() "
        + "where assignment_id=?", originalId);
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameSkill))
        .andExpect(status().isConflict());
    db.update("update aitutor.assignments set assigned_at=now()-interval '8 days' where id=?", originalId);
    db.update("update aitutor.assignment_students set status='ASSIGNED',completed_at=null "
        + "where assignment_id=?", originalId);
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameSkill))
        .andExpect(status().isConflict());
    db.update("update aitutor.assignment_students set status='COMPLETED',completed_at=now() "
        + "where assignment_id=?", originalId);
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameSkill))
        .andExpect(status().isCreated());
    assertEquals(2, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));
  }

  @Test
  void warnsForRecentlyClosedAssignmentWithinSevenDaysButNotOutsideWindow() throws Exception {
    long teacher = teacherId();
    long student = studentId();
    long grade = db.queryForObject("select grade_id from aitutor.users where id=?",
        Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?",
        String.class, student);
    long classId = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "BR19 boundary test", "gradeId", grade))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString())
        .path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());
    long exercise = db.queryForObject("select e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id where s.grade_id=? "
        + "and e.status='APPROVED' and exists (select 1 from aitutor.lesson_exercises le "
        + "join aitutor.lessons l on l.id=le.lesson_id where le.exercise_id=e.id "
        + "and l.status='PUBLISHED') order by e.id limit 1", Long.class, grade);
    String assignmentBody = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Recently closed BR19", "kind", "PRACTICE",
        "contentIds", List.of(exercise), "studentIds", List.of(student)));
    long originalId = json.readTree(mvc.perform(post("/api/v1/teacher/assignments")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(assignmentBody)).andExpect(status().isCreated()).andReturn().getResponse()
        .getContentAsString()).path("id").asLong();
    db.update("update aitutor.assignments set status='CLOSED', "
        + "assigned_at=now()-interval '7 days' + interval '30 seconds' where id=?", originalId);
    db.update("update aitutor.assignment_students set status='COMPLETED',completed_at=now() "
        + "where assignment_id=?", originalId);

    String sameContentBody = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Same content inside BR19 window", "kind", "PRACTICE",
        "contentIds", List.of(exercise), "studentIds", List.of(student)));
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameContentBody))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("SIMILAR_ASSIGNMENT"));

    db.update("update aitutor.assignments set assigned_at=now()-interval '7 days' "
        + "- interval '30 seconds' where id=?", originalId);
    mvc.perform(post("/api/v1/teacher/assignments").session(session(teacher)).with(csrf())
        .contentType(MediaType.APPLICATION_JSON).content(sameContentBody))
        .andExpect(status().isCreated());
    assertEquals(2, db.queryForObject("select count(*) from aitutor.assignments where classroom_id=?",
        Integer.class, classId));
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

  @Test
  void practiceAssignmentCanBeEditedBeforeStartAndSoftClosedWithoutStrandingAttempt() throws Exception {
    long teacher = teacherId();
    long student = studentId();
    long gradeId = db.queryForObject("select grade_id from aitutor.users where id=?", Long.class, student);
    String username = db.queryForObject("select username from aitutor.users where id=?", String.class, student);
    long classId = json.readTree(mvc.perform(post("/api/v1/teacher/classes")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("name", "Assignment management test", "gradeId", gradeId))))
        .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).path("id").asLong();
    mvc.perform(post("/api/v1/teacher/classes/{id}/students", classId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(Map.of("username", username))))
        .andExpect(status().isCreated());

    var exercise = db.queryForMap("select e.id,v.question_data->>'id' public_id,"
        + "v.question_data::text question from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id "
        + "join aitutor.exercise_versions v on v.exercise_id=e.id and v.version_number="
        + "(select max(version_number) from aitutor.exercise_versions where exercise_id=e.id) "
        + "join aitutor.lesson_exercises le on le.exercise_id=e.id "
        + "join aitutor.lessons l on l.id=le.lesson_id "
        + "where s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "and v.question_data->>'type'='MULTIPLE_CHOICE' order by e.id limit 1", gradeId);
    long exerciseId = ((Number) exercise.get("id")).longValue();
    String createBody = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Original practice title", "kind", "PRACTICE", "contentIds", List.of(exerciseId),
        "studentIds", List.of(student)));
    long assignmentId = json.readTree(mvc.perform(post("/api/v1/teacher/assignments")
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(createBody)).andExpect(status().isCreated()).andReturn()
        .getResponse().getContentAsString()).path("id").asLong();

    String updateBody = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Updated practice title", "contentIds", List.of(exerciseId),
        "studentIds", List.of(student)));
    mvc.perform(put("/api/v1/teacher/assignments/{id}", assignmentId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(updateBody)).andExpect(status().isOk())
        .andExpect(jsonPath("$.title").value("Updated practice title"));
    mvc.perform(put("/api/v1/teacher/assignments/{id}", assignmentId)
        .session(session(teacher)).contentType(MediaType.APPLICATION_JSON)
        .content(updateBody)).andExpect(status().isForbidden());

    JsonNode opened = json.readTree(mvc.perform(post(
        "/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    String attemptId = opened.path("run").path("id").asText();
    long numericAttemptId = Long.parseLong(attemptId.substring("attempt-".length()));

    long otherExercise = db.queryForObject("select e.id from aitutor.exercises e "
        + "join aitutor.exercise_skills es on es.exercise_id=e.id "
        + "join aitutor.skills s on s.id=es.skill_id join aitutor.lesson_exercises le "
        + "on le.exercise_id=e.id join aitutor.lessons l on l.id=le.lesson_id "
        + "where s.grade_id=? and e.status='APPROVED' and l.status='PUBLISHED' "
        + "and e.id<>? order by e.id limit 1", Long.class, gradeId, exerciseId);
    String changedContent = json.writeValueAsString(Map.of("classroomId", classId,
        "title", "Updated practice title", "contentIds", List.of(otherExercise),
        "studentIds", List.of(student)));
    mvc.perform(put("/api/v1/teacher/assignments/{id}", assignmentId)
        .session(session(teacher)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(changedContent)).andExpect(status().isBadRequest());
    long otherTeacher = DatabaseUserFixtures.approvedTeacher(db);
    mvc.perform(post("/api/v1/teacher/assignments/{id}/close", assignmentId)
        .session(session(otherTeacher)).with(csrf())).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/assignments/{id}/close", assignmentId)
        .session(session(teacher))).andExpect(status().isForbidden());
    mvc.perform(post("/api/v1/teacher/assignments/{id}/close", assignmentId)
        .session(session(teacher)).with(csrf()))
        .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));

    assertEquals(1, db.queryForObject("select count(*) from aitutor.attempts "
        + "where id=? and assignment_id=? and student_id=? and status='IN_PROGRESS'",
        Integer.class, numericAttemptId, assignmentId, student));
    mvc.perform(get("/api/v1/learning/assignments").session(session(student)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[?(@.id == " + assignmentId + ")].status", hasItem("IN_PROGRESS")));
    mvc.perform(get("/api/v1/learning/assignments/{id}/exercises", assignmentId)
        .session(session(student))).andExpect(status().isOk());
    mvc.perform(post("/api/v1/learning/assignments/{id}/practice/exercises/{exercise}/runs",
        assignmentId, exercise.get("public_id")).session(session(student)).with(csrf()))
        .andExpect(status().isOk()).andExpect(jsonPath("$.run.id").value(attemptId));

    JsonNode question = json.readTree(String.valueOf(exercise.get("question")));
    String answer = json.writeValueAsString(Map.of("type", "MULTIPLE_CHOICE",
        "optionId", question.path("options").get(0).path("id").asText()));
    mvc.perform(post("/api/v1/learning/practice/runs/{id}/submit", attemptId)
        .session(session(student)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
        .content(answer)).andExpect(status().isOk());
    assertEquals(1, db.queryForObject("select count(*) from aitutor.attempts "
        + "where id=? and assignment_id=? and status='SUBMITTED'", Integer.class,
        numericAttemptId, assignmentId));
  }
}
