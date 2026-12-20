package com.aitutor.modules.teacher.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.aitutor.modules.teacher.service.TeacherInsightsService;
import jakarta.transaction.Transactional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherMasteryRecommendationDatabaseTest {
  @Autowired JdbcTemplate db;
  @Autowired TeacherInsightsService service;

  @Test void developingAssessmentCreatesOneReviewPerSessionUntilANewAssessment() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    long skillId = db.queryForObject("select id from aitutor.skills where code='NUM-01'", Long.class);
    long gradeId = db.queryForObject("select grade_id from aitutor.skills where id=?", Long.class, skillId);
    long teacherId = db.queryForObject("insert into aitutor.users(username,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class, "mastery-teacher-" + suffix);
    long studentId = student("developing-" + suffix, gradeId);
    long nearlyId = student("nearly-" + suffix, gradeId);
    long unassessedId = student("unassessed-" + suffix, gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values('Mastery recommendation test',?,?,?) returning id", Long.class, "MASTER-" + suffix, gradeId, teacherId);
    for (long id : new long[]{studentId, nearlyId, unassessedId})
      db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, id);
    mastery(studentId, skillId, "DEVELOPING");
    mastery(nearlyId, skillId, "NEARLY_MASTERED");
    mastery(unassessedId, skillId, "DEVELOPING");
    long firstSession = completedSession(studentId, skillId, 1, 2);
    completedSession(nearlyId, skillId, 1, 3);

    // The first published exercise was answered correctly, so recommend the next untouched one.
    long firstExercise = exercise("EX-N01-01");
    long version = db.queryForObject("select id from aitutor.exercise_versions where exercise_id=? "
        + "order by version_number desc limit 1", Long.class, firstExercise);
    long lesson = db.queryForObject("select lesson_id from aitutor.lesson_exercises where exercise_id=? limit 1", Long.class, firstExercise);
    db.update("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,context,status,"
        + "is_correct,score,started_at,submitted_at) values(?,?,?,?,'PRACTICE','SUBMITTED',true,1,now(),now())",
        studentId, firstExercise, version, lesson);

    var teacherSession = new MockHttpSession();
    teacherSession.setAttribute("userId", teacherId);
    var first = service.refreshRecommendations(teacherSession, classId);
    assertEquals(1, first.size());
    assertEquals(studentId, first.get(0).studentId());
    assertEquals("Kết quả kiểm tra gần nhất 2/5, mức Đang phát triển", first.get(0).reason());
    assertEquals(exercise("EX-N01-02"), first.get(0).suggestedExerciseId());
    assertEquals(0, first.get(0).evidenceAttemptCount());
    assertEquals(1, service.refreshRecommendations(teacherSession, classId).size());

    long recommendationId = first.get(0).id();
    String key = db.queryForObject("select recommendation_key from aitutor.recommendations where id=?", String.class, recommendationId);
    assertTrue(key.endsWith(":ASSESSMENT:" + firstSession));
    db.update("update aitutor.recommendations set status='REJECTED',reviewed_at=now() where id=?", recommendationId);
    assertEquals(1, service.refreshRecommendations(teacherSession, classId).size());

    long secondSession = completedSession(studentId, skillId, 2, 1);
    var afterNewAssessment = service.refreshRecommendations(teacherSession, classId);
    assertEquals(2, afterNewAssessment.size());
    assertEquals(1, afterNewAssessment.stream().filter(item -> "PENDING".equals(item.status())).count());
    assertEquals("Kết quả kiểm tra gần nhất 1/5, mức Đang phát triển", afterNewAssessment.get(0).reason());
    String secondKey = db.queryForObject("select recommendation_key from aitutor.recommendations where id=?", String.class,
        afterNewAssessment.get(0).id());
    assertTrue(secondKey.endsWith(":ASSESSMENT:" + secondSession));
  }

  private long student(String name, long gradeId) {
    return db.queryForObject("insert into aitutor.users(username,role,status,grade_id,email_verified_at) "
        + "values(?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, name, gradeId);
  }

  private void mastery(long studentId, long skillId, String level) {
    db.update("insert into aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,"
        + "independent_correct_count,last_assessed_at) values(?,?,?,0.4,1,0,now())", studentId, skillId, level);
  }

  private long completedSession(long studentId, long skillId, int attempt, int correct) {
    long assessmentId = db.queryForObject("select id from aitutor.assessments where code='assessment-num-01-a'", Long.class);
    long lessonId = db.queryForObject("select lesson_id from aitutor.lesson_exercises where exercise_id=? limit 1",
        Long.class, exercise("EX-N01-01"));
    return db.queryForObject("insert into aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,"
        + "question_set_version,attempt_number,status,started_at,completed_at,correct_count,total_count) "
        + "values(?,?,?,?,'mastery-recommendation-fixture',?,'COMPLETED',now()-interval '2 minutes',now(),?,5) returning id",
        Long.class, assessmentId, studentId, skillId, lessonId, attempt, correct);
  }

  private long exercise(String code) {
    return db.queryForObject("select id from aitutor.exercises where code=?", Long.class, code);
  }
}
