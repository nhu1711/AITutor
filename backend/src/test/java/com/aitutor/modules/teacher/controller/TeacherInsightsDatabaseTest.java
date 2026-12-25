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
    mvc.perform(get("/api/v1/teacher/classes/{id}/current-errors", classId).session(session(teacherId)))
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
  void teacherSeesCurrentWrongQuestionsAndCanOpenTheLatestWrongAttemptWithoutReceivingTheAnswerKey() throws Exception {
    String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    long gradeId = db.queryForObject("select min(id) from aitutor.grades", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-current-detail-" + suffix, "Current error teacher");
    long otherTeacherId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class,
        "teacher-current-other-" + suffix, "Other current error teacher");
    long studentId = db.queryForObject("insert into aitutor.users(username,full_name,role,status,grade_id,email_verified_at) "
        + "values(?,?,'STUDENT','ACTIVE',?,now()) returning id", Long.class,
        "student-current-detail-" + suffix, "Current error student", gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values(?,?,?,?) returning id", Long.class, "Current error class", "CURRENT-" + suffix,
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

    String path = "/api/v1/teacher/classes/{classroomId}/current-errors";
    mvc.perform(get(path, classId).session(session(teacherId))).andExpect(status().isOk())
        .andExpect(jsonPath("$[0].studentId").value(studentId))
        .andExpect(jsonPath("$[0].attemptId").value(attemptId))
        .andExpect(jsonPath("$[0].skillCode").value(exercise.get("skill_code")))
        .andExpect(jsonPath("$[0].exerciseCode").value(exercise.get("exercise_code")))
        .andExpect(jsonPath("$[0].context").value("PRACTICE"))
        .andExpect(jsonPath("$[0].attemptNumber").value(2))
        .andExpect(jsonPath("$[0].answerData").doesNotExist())
        .andExpect(jsonPath("$[0].answerKey").doesNotExist());
    mvc.perform(get(path, classId).session(session(otherTeacherId))).andExpect(status().isForbidden());
    mvc.perform(get(path, classId)).andExpect(status().isUnauthorized());

    // Answering the same question correctly later clears the mistake.
    db.update("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,context,status,is_correct,"
        + "attempt_number,started_at,submitted_at) values(?,?,?,'PRACTICE','SUBMITTED',true,3,"
        + "now()-interval '30 seconds',now())", studentId, exercise.get("exercise_id"), exercise.get("version_id"));
    mvc.perform(get(path, classId).session(session(teacherId))).andExpect(status().isOk())
        .andExpect(jsonPath("$").isEmpty());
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
