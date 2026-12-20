package com.aitutor.modules.teacher.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;

import jakarta.transaction.Transactional;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("database")
@EnabledIfEnvironmentVariable(named = "TEACHER_DB_TEST", matches = "true")
@Transactional
class TeacherRecommendationExerciseSelectionDatabaseTest {
  @Autowired JdbcTemplate db;
  @Autowired TeacherInsightsRepository repository;

  @Test
  void choosesUntouchedExerciseMatchingObservedErrorInsteadOfSmallestId() {
    String suffix = UUID.randomUUID().toString().substring(0, 8);
    long gradeId = db.queryForObject("select grade_id from aitutor.skills where code='NUM-01'", Long.class);
    long teacherId = db.queryForObject("insert into aitutor.users(username,role,status,email_verified_at,teacher_approval_status) "
        + "values(?,'TEACHER','ACTIVE',now(),'APPROVED') returning id", Long.class, "rec-teacher-" + suffix);
    long studentId = db.queryForObject("insert into aitutor.users(username,role,status,grade_id,email_verified_at) "
        + "values(?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, "rec-student-" + suffix, gradeId);
    long classId = db.queryForObject("insert into aitutor.classrooms(name,class_code,grade_id,teacher_id) "
        + "values('Recommendation test',?,?,?) returning id", Long.class, "REC-" + suffix, gradeId, teacherId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, studentId);
    addErrorAttempts(studentId, "OBJECT_SELECTION_INCOMPLETE");
    assertEquals(exercise("EX-N01-02"), recommendedExercise(classId, studentId));

    // A recently correct matching exercise is skipped while another untouched one exists.
    addAttempt(studentId, exercise("EX-N01-02"), true);
    assertEquals(exercise("EX-N01-05"), recommendedExercise(classId, studentId));
    addAttempt(studentId, exercise("EX-N01-05"), true);
    // No matching untouched or recently wrong exercise remains: retain the old smallest-id fallback.
    assertEquals(exercise("EX-N01-01"), recommendedExercise(classId, studentId));
    addAttempt(studentId, exercise("EX-N01-02"), false);
    assertEquals(exercise("EX-N01-02"), recommendedExercise(classId, studentId));

    long dragStudent = db.queryForObject("insert into aitutor.users(username,role,status,grade_id,email_verified_at) "
        + "values(?,'STUDENT','ACTIVE',?,now()) returning id", Long.class, "rec-drag-" + suffix, gradeId);
    db.update("insert into aitutor.classroom_students(classroom_id,student_id) values(?,?)", classId, dragStudent);
    addErrorAttempts(dragStudent, "TARGET_COUNT_MISMATCH");
    assertEquals(exercise("EX-N01-03"), recommendedExercise(classId, dragStudent));
  }

  private long recommendedExercise(long classId, long studentId) {
    Map<String, Object> signal = repository.recommendationSignals(classId).stream()
        .filter(row -> studentId == ((Number) row.get("student_id")).longValue()
            && "NUM-01".equals(row.get("skill_code"))).findFirst().orElseThrow();
    return ((Number) signal.get("exercise_id")).longValue();
  }

  private void addErrorAttempts(long studentId, String code) {
    long errorId = db.queryForObject("select id from aitutor.error_types where code=?", Long.class, code);
    for (int i = 0; i < 2; i++) {
      long attemptId = addAttempt(studentId, exercise("EX-N01-01"), false);
      db.update("insert into aitutor.error_evidences(attempt_id,error_type_id,description,confidence,detected_at) "
          + "values(?,?,'Observed answer state',1,now())", attemptId, errorId);
    }
  }

  private long addAttempt(long studentId, long exerciseId, boolean correct) {
    long versionId = db.queryForObject("select id from aitutor.exercise_versions where exercise_id=? order by version_number desc limit 1", Long.class, exerciseId);
    long lessonId = db.queryForObject("select lesson_id from aitutor.lesson_exercises where exercise_id=? limit 1", Long.class, exerciseId);
    return db.queryForObject("insert into aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,context,status,is_correct,score,started_at,submitted_at) "
        + "values(?,?,?,?,'PRACTICE','SUBMITTED',?,?,now()-interval '2 minutes',now()) returning id",
        Long.class, studentId, exerciseId, versionId, lessonId, correct, correct ? 1 : 0);
  }

  private long exercise(String code) {
    return db.queryForObject("select id from aitutor.exercises where code=?", Long.class, code);
  }
}
