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

/**
 * A student's mistakes are the questions whose latest valid attempt is wrong, per skill. The suggestion
 * follows the latest wrong question and goes away once that question is answered correctly.
 */
@SpringBootTest
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherCurrentErrorsDatabaseTest {
  @Autowired JdbcTemplate db;
  @Autowired TeacherInsightsService service;

  private long teacherId;
  private long studentId;
  private long classId;
  private MockHttpSession teacher;

  private void setUp() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    long gradeId = db.queryForObject("select grade_id from aitutor.skills where code='NUM-01'", Long.class);
    teacherId = db.queryForObject("insert into aitutor.users(username,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class, "err-teacher-" + suffix);
    studentId = db.queryForObject("insert into aitutor.users(username,role,status,grade_id,email_verified_at) "
        + "values(?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, "err-student-" + suffix, gradeId);
    classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values('Current error test',?,?,?) returning id", Long.class, "ERR-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);
    teacher = new MockHttpSession();
    teacher.setAttribute("userId", teacherId);
  }

  @Test void latestWrongQuestionDrivesTheSuggestionAndACorrectRetryClearsIt() {
    setUp();
    long q1 = exercise("EX-N01-01");
    long q2 = exercise("EX-N01-02");

    // Attempt 1: question 1 wrong, question 2 right -> only question 1 is a mistake, suggested at once.
    attempt(q1, false);
    attempt(q2, true);
    var first = service.refreshRecommendations(teacher, classId);
    assertEquals(1, first.size());
    assertEquals(q1, first.get(0).suggestedExerciseId());
    assertEquals(1, first.get(0).wrongQuestionCount());
    assertEquals(1, service.currentErrors(teacher, classId).size());

    // Attempt 2: question 1 right, question 2 wrong -> the mistake is now question 2 only.
    attempt(q1, true);
    attempt(q2, false);
    var errors = service.currentErrors(teacher, classId);
    assertEquals(1, errors.size());
    assertEquals(q2, errors.get(0).exerciseId());
    var second = service.refreshRecommendations(teacher, classId);
    assertEquals(1, second.stream().filter(item -> "PENDING".equals(item.status())).count());
    assertEquals(q2, second.get(0).suggestedExerciseId());

    // Fixing question 2 clears the mistake and withdraws the pending suggestion.
    attempt(q2, true);
    assertTrue(service.currentErrors(teacher, classId).isEmpty());
    assertEquals(0, service.refreshRecommendations(teacher, classId).stream()
        .filter(item -> "PENDING".equals(item.status())).count());
  }

  @Test void aSuggestionTheTeacherAlreadyReviewedIsNotSuggestedAgainForTheSameWrongAnswer() {
    setUp();
    long q1 = exercise("EX-N01-01");
    attempt(q1, false);
    long recommendationId = service.refreshRecommendations(teacher, classId).get(0).id();
    db.update("update aitutor.recommendations set status='REJECTED',reviewed_at=now() where id=?", recommendationId);
    assertEquals(0, service.refreshRecommendations(teacher, classId).stream()
        .filter(item -> "PENDING".equals(item.status())).count());

    // A new wrong answer on the same question is new evidence, so it is suggested again.
    attempt(q1, false);
    assertEquals(1, service.refreshRecommendations(teacher, classId).stream()
        .filter(item -> "PENDING".equals(item.status())).count());
  }

  private long attempt(long exerciseId, boolean correct) {
    long versionId = db.queryForObject("select id from aitutor.exercise_versions where exercise_id=? "
        + "order by version_number desc limit 1", Long.class, exerciseId);
    long lessonId = db.queryForObject("select lesson_id from aitutor.lesson_exercises where exercise_id=? limit 1",
        Long.class, exerciseId);
    int number = db.queryForObject("select coalesce(max(attempt_number),0)+1 from aitutor.attempts "
        + "where student_id=? and exercise_id=?", Integer.class, studentId, exerciseId);
    return db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,"
        + "context,status,is_correct,score,attempt_number,started_at,submitted_at) "
        + "values(?,?,?,?,'PRACTICE','SUBMITTED',?,?,?,clock_timestamp()-interval '1 minute',clock_timestamp()) returning id",
        Long.class, studentId, exerciseId, versionId, lessonId, correct, correct ? 1 : 0, number);
  }

  private long exercise(String code) {
    return db.queryForObject("select id from aitutor.exercises where code=?", Long.class, code);
  }
}
