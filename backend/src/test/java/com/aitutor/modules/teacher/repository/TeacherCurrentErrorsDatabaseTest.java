package com.aitutor.modules.teacher.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.aitutor.modules.teacher.dto.TeacherInsightDtos.BatchRecommendationReview;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.Recommendation;
import com.aitutor.modules.teacher.dto.TeacherInsightDtos.SuggestionRef;
import com.aitutor.modules.teacher.service.TeacherInsightsService;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;

/**
 * A student's mistakes are the questions whose latest valid attempt is wrong. Every one of them is its own
 * suggestion, and it goes away once that question is answered correctly.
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

  private List<Recommendation> pending() {
    return service.recommendations(teacher, classId).stream().filter(item -> "PENDING".equals(item.status())).toList();
  }

  @Test void everyWrongQuestionIsOneSuggestionAndACorrectRetryClearsIt() {
    setUp();
    long q1 = exercise("EX-N01-01");
    long q2 = exercise("EX-N01-02");

    // Attempt 1: question 1 wrong, question 2 right -> only question 1 is a mistake, suggested at once.
    attempt(q1, false);
    attempt(q2, true);
    assertEquals(1, pending().size());
    assertEquals(q1, pending().get(0).exerciseId());
    assertEquals(1, service.currentErrors(teacher, classId).size());

    // Attempt 2: question 1 right, question 2 wrong -> the mistake (and the suggestion) is question 2 only.
    attempt(q1, true);
    attempt(q2, false);
    assertEquals(q2, service.currentErrors(teacher, classId).get(0).exerciseId());
    assertEquals(1, pending().size());
    assertEquals(q2, pending().get(0).exerciseId());

    // Two wrong questions of the same skill are two suggestions (not one per skill).
    attempt(q1, false);
    assertEquals(2, pending().size());

    // Fixing both clears the mistakes and the suggestions with them.
    attempt(q1, true);
    attempt(q2, true);
    assertTrue(service.currentErrors(teacher, classId).isEmpty());
    assertTrue(pending().isEmpty());
  }

  @Test void aDecisionHidesTheSuggestionUntilTheQuestionIsAnsweredWrongAgain() {
    setUp();
    long q1 = exercise("EX-N01-01");
    long wrongAttempt = attempt(q1, false);
    var result = service.reviewBatch(teacher, classId, new BatchRecommendationReview(
        List.of(new SuggestionRef(studentId, q1, wrongAttempt, null)), "REJECTED", null, null, null, null), false);
    assertEquals("REJECTED", result.status());
    assertTrue(pending().isEmpty());

    // A new wrong answer on the same question is new evidence, so it is suggested again.
    attempt(q1, false);
    assertEquals(1, pending().size());
  }

  @Test void acceptingAssignsOnePracticeWithEveryWrongQuestionOfTheStudent() {
    setUp();
    long q1 = exercise("EX-N01-01");
    long q2 = exercise("EX-N01-02");
    long a1 = attempt(q1, false);
    long a2 = attempt(q2, false);
    var result = service.reviewBatch(teacher, classId, new BatchRecommendationReview(
        List.of(new SuggestionRef(studentId, q1, a1, null), new SuggestionRef(studentId, q2, a2, null)),
        "ACCEPTED", null, null, null, null), false);
    assertEquals(1, result.assignmentIds().size());
    assertEquals(2, db.queryForObject("select count(*) from aitutor.assignment_items where assignment_id=?",
        Integer.class, result.assignmentIds().get(0)));
    assertTrue(pending().isEmpty());
    // The questions stay wrong until the child redoes them, but nothing is left to decide.
    assertEquals(2, service.currentErrors(teacher, classId).size());
  }

  @Test void aQuestionSentBackForReviewClearsOnceTheReviewExerciseIsAnsweredCorrectly() {
    setUp();
    long q1 = exercise("EX-N01-01");
    long review = exercise("EX-N01-02");
    long wrongAttempt = attempt(q1, false);
    // The teacher reviews question 1 with another exercise (as happens for test questions, which cannot be practised).
    var result = service.reviewBatch(teacher, classId, new BatchRecommendationReview(
        List.of(new SuggestionRef(studentId, q1, wrongAttempt, review)), "MODIFIED", null, null, null, null), false);
    assertEquals(1, result.assignmentIds().size());
    assertEquals(1, service.currentErrors(teacher, classId).size());

    // A wrong review answer keeps question 1 wrong and the review question itself becomes a mistake.
    attempt(review, false);
    assertEquals(2, service.currentErrors(teacher, classId).size());

    // A correct review answer clears both, so nothing is suggested any more.
    attempt(review, true);
    assertTrue(service.currentErrors(teacher, classId).isEmpty());
    assertTrue(pending().isEmpty());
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
