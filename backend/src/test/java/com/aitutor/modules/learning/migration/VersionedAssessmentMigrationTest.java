package com.aitutor.modules.learning.migration;

import static org.junit.jupiter.api.Assertions.*;

import com.aitutor.modules.learning.repository.TeacherLearningRepository;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import com.aitutor.modules.learning.repository.LearningRepository;
import com.aitutor.modules.learning.service.CurriculumLearningService;
import com.aitutor.modules.learning.service.GradingDispatcher;
import com.aitutor.modules.learning.service.Num01Evidence;
import com.aitutor.modules.learning.service.Num01Grader;
import com.aitutor.modules.learning.service.Num01MasteryPolicy;
import com.aitutor.modules.learning.service.StudentLearningService;
import com.aitutor.modules.learning.service.MasteryPolicyRegistry;
import com.aitutor.modules.learning.service.Num01VersionedMasteryPolicy;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;

/** Opt-in only. This test creates databases, never drops databases or accesses backend/.env. */
@EnabledIfEnvironmentVariable(named = "AITUTOR_V11_DISPOSABLE_PORT", matches = "[0-9]+")
class VersionedAssessmentMigrationTest {
  private static final String USER = "isolated_admin";
  private static final String PORT = System.getenv("AITUTOR_V11_DISPOSABLE_PORT");
  private static final String DIRECTORY = System.getenv("AITUTOR_V11_DISPOSABLE_DATADIR");

  private String database() throws Exception {
    assertNotNull(DIRECTORY, "Explicit disposable data directory is mandatory");
    Path expected = Path.of(DIRECTORY).toRealPath();
    assertTrue(expected.getParent().getFileName().toString().startsWith("aitutor_v11_disposable_"));
    String base = "jdbc:postgresql://127.0.0.1:" + Integer.parseInt(PORT) + "/";
    String name = "aitutor_v11_test_" + UUID.randomUUID().toString().replace("-", "");
    try (Connection c = DriverManager.getConnection(base + "postgres", USER, ""); Statement s = c.createStatement()) {
      try (ResultSet rs = s.executeQuery("SELECT current_setting('cluster_name'), current_setting('data_directory'), current_user")) {
        assertTrue(rs.next());
        assertEquals("aitutor_v11_disposable", rs.getString(1));
        assertEquals(expected, Path.of(rs.getString(2)).toRealPath());
        assertEquals(USER, rs.getString(3));
      }
      s.execute("CREATE DATABASE " + name);
    }
    return base + name;
  }

  private Flyway flyway(String url, String target) {
    var config = Flyway.configure().dataSource(url, USER, "").schemas("aitutor").defaultSchema("aitutor");
    if (target != null) config.target(MigrationVersion.fromVersion(target));
    return config.load();
  }
  private Connection connect(String url) throws SQLException { return DriverManager.getConnection(url, USER, ""); }
  private void sql(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement()) { s.execute(sql); } }
  private long number(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) { assertTrue(r.next()); return r.getLong(1); } }
  private String text(Connection c, String sql) throws SQLException { try (Statement s = c.createStatement(); ResultSet r = s.executeQuery(sql)) { assertTrue(r.next()); return r.getString(1); } }

  @Test void cleanV1ToV12Upgrade() throws Exception {
    String url = database();
    flyway(url, "10").migrate();
    flyway(url, null).migrate();
    try (Connection c = connect(url)) {
      assertEquals(12, number(c, "SELECT max(version::int) FROM aitutor.flyway_schema_history WHERE success AND version ~ '^[0-9]+$'"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_question_sets"));
      String role = "v11_untrusted_" + UUID.randomUUID().toString().replace("-", "");
      sql(c, "CREATE ROLE " + role + " NOLOGIN");
      assertEquals(0, number(c, "SELECT CASE WHEN has_function_privilege('" + role + "','aitutor.publish_exercise_version(bigint)','EXECUTE') THEN 1 ELSE 0 END"));
      assertEquals(0, number(c, "SELECT CASE WHEN has_table_privilege('" + role + "','aitutor.assessment_question_sets','UPDATE') THEN 1 ELSE 0 END"));
    }
  }

  @Test void upgradePreservesHistoricalNum01AndTeacherReads() throws Exception {
    String url = database(); flyway(url, "10").migrate();
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role,grade_id) SELECT 'v11_student','STUDENT',id FROM aitutor.grades WHERE grade_number=1");
      sql(c, "INSERT INTO aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,status,completed_at,correct_count,total_count) "
          + "SELECT a.id,u.id,s.id,l.id,'legacy-set-a',1,'COMPLETED',now(),1,1 FROM aitutor.assessments a,aitutor.users u,aitutor.skills s,aitutor.lessons l WHERE u.username='v11_student' AND s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1");
      sql(c, "INSERT INTO aitutor.assessment_session_questions(session_id,exercise_id,exercise_version_id,order_index) SELECT x.id,e.id,v.id,1 FROM aitutor.assessment_sessions x,aitutor.exercises e JOIN aitutor.exercise_versions v ON v.exercise_id=e.id WHERE e.code='ASMT-N01-01' LIMIT 1");
      sql(c, "INSERT INTO aitutor.attempts(student_id,exercise_id,exercise_version_id,lesson_id,assessment_id,assessment_session_id,context,answer_data,is_correct,score,status,submitted_at) SELECT x.student_id,q.exercise_id,q.exercise_version_id,x.lesson_id,x.assessment_id,x.id,'ASSESSMENT','{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"saved\"}'::jsonb,true,1,'SUBMITTED',now() FROM aitutor.assessment_sessions x JOIN aitutor.assessment_session_questions q ON q.session_id=x.id");
      sql(c, "INSERT INTO aitutor.mastery(student_id,skill_id,mastery_level,mastery_score,attempt_count,independent_correct_count) SELECT student_id,skill_id,'NEARLY_MASTERED',1,1,0 FROM aitutor.assessment_sessions");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='v11_student'");
      long skill = number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-01'");
      String before = text(c, "SELECT answer_data::text FROM aitutor.attempts LIMIT 1");
      var ds = new DriverManagerDataSource(url, USER, "");
      var teacher = new TeacherLearningRepository(new JdbcTemplate(ds));
      var sessionsBefore = teacher.sessions(student, skill);
      var attemptsBefore = teacher.assessmentAttempts(student, skill);
      flyway(url, null).migrate();
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots"));
      assertEquals(before, text(c, "SELECT answer_data::text FROM aitutor.attempts LIMIT 1"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NULL AND policy_version IS NULL AND max_score IS NULL"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_session_questions"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.mastery WHERE mastery_level='NEARLY_MASTERED'"));
      assertEquals(sessionsBefore, teacher.sessions(student, skill));
      assertEquals(attemptsBefore, teacher.assessmentAttempts(student, skill));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications"));
      var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
      var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
          new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
          new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
      var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
      long oldSession = number(c, "SELECT id FROM aitutor.assessment_sessions WHERE student_id=" + student);
      assertEquals("DEVELOPING", tx.execute(t -> service.complete(student, "session-" + oldSession)).get("mastery"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots"));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.mastery WHERE mastery_level='NEARLY_MASTERED'"));
    }
  }

  @Test void publicationImmutabilityRetirementAndConcurrency() throws Exception {
    String url = database(); flyway(url, null).migrate();
    try (Connection c = connect(url)) {
      long version = number(c, "SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-01'");
      long exercise = number(c, "SELECT exercise_id FROM aitutor.exercise_versions WHERE id=" + version);
      long set = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'A',1,'policy-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1 RETURNING id");
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set));
      assertEquals("DRAFT", text(c, "SELECT status FROM aitutor.assessment_question_sets WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)"));
      var badReference = assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",2," + (exercise + 99999) + "," + version + ",1)"));
      assertEquals("23503", badReference.getSQLState());
      sql(c, "SELECT aitutor.publish_exercise_version(" + version + ")");
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET answer_key='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET question_data='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET grading_rule='{}'::jsonb WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET version_number=9 WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.exercise_versions SET exercise_id=exercise_id+10000 WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.exercise_versions WHERE id=" + version));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.exercise_version_publications WHERE exercise_version_id=" + version));
      sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)");
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + set + ",1," + exercise + "," + version + ",1)"));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT assessment_id,skill_id,lesson_id,'A',1,'other' FROM aitutor.assessment_question_sets WHERE id=" + set));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set);
      assertEquals(1, number(c, "SELECT max_score FROM aitutor.assessment_question_sets WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_set_questions SET order_index=2 WHERE question_set_id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_set_questions WHERE question_set_id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET policy_version='changed' WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_question_sets WHERE id=" + set));
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('session-student-1','STUDENT'),('session-student-2','STUDENT')");
      String sessionInsert = "INSERT INTO aitutor.assessment_sessions(assessment_id,student_id,skill_id,lesson_id,question_set_version,attempt_number,total_count,question_set_id,policy_version,max_score) "
          + "SELECT assessment_id,(SELECT id FROM aitutor.users WHERE username='%s'),skill_id,lesson_id,'set-a',1,%d,id,policy_version,max_score FROM aitutor.assessment_question_sets WHERE id=" + set;
      assertThrows(SQLException.class, () -> sql(c, sessionInsert.formatted("session-student-1", 2)));
      long session = number(c, sessionInsert.formatted("session-student-1", 1) + " RETURNING id");
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_session_questions VALUES (" + session + "," + exercise + "," + version + ",2)"));
      sql(c, "INSERT INTO aitutor.assessment_session_questions VALUES (" + session + "," + exercise + "," + version + ",1)");
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_session_questions WHERE session_id=" + session));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_sessions SET policy_version='changed' WHERE id=" + session));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='RETIRED' WHERE id=" + set);
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + set));
      assertThrows(SQLException.class, () -> sql(c, sessionInsert.formatted("session-student-2", 1)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_session_questions WHERE session_id=" + session));

      long second = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key) VALUES (" + exercise + ",2,'{}','{}') RETURNING id");
      var start = new CountDownLatch(1); var pool = Executors.newFixedThreadPool(2);
      try {
        var tasks = List.of(version, second).stream().map(id -> pool.submit(() -> {
          try (Connection worker = connect(url)) { assertTrue(start.await(10, TimeUnit.SECONDS)); sql(worker, "SELECT aitutor.publish_exercise_version(" + id + ")"); return null; }
        })).toList();
        start.countDown();
        for (var task : tasks) task.get(20, TimeUnit.SECONDS);
      } finally { pool.shutdownNow(); }
      assertEquals(2, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications WHERE exercise_id=" + exercise));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.exercise_version_publications WHERE exercise_id=" + exercise + " AND is_current"));

      long third = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key) VALUES (" + exercise + ",3,'{}','{}') RETURNING id");
      try (Connection oldSnapshot = connect(url)) {
        oldSnapshot.setTransactionIsolation(Connection.TRANSACTION_REPEATABLE_READ);
        oldSnapshot.setAutoCommit(false);
        assertEquals("{}", text(oldSnapshot, "SELECT question_data::text FROM aitutor.exercise_versions WHERE id=" + third));
        sql(c, "SELECT aitutor.publish_exercise_version(" + third + ")");
        assertThrows(SQLException.class, () -> sql(oldSnapshot, "UPDATE aitutor.exercise_versions SET question_data='{\"tampered\":true}'::jsonb WHERE id=" + third));
        oldSnapshot.rollback();
      }
      assertEquals("{}", text(c, "SELECT question_data::text FROM aitutor.exercise_versions WHERE id=" + third));

      long otherVersion = number(c, "SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-02'");
      long otherExercise = number(c, "SELECT exercise_id FROM aitutor.exercise_versions WHERE id=" + otherVersion);
      sql(c, "SELECT aitutor.publish_exercise_version(" + otherVersion + ")");
      long raceSet = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT assessment_id,skill_id,lesson_id,'B',1,'policy-v1' FROM aitutor.assessment_question_sets WHERE id=" + set + " RETURNING id");
      sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",1," + exercise + "," + version + ",1)");
      var duplicateOrder = assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",1," + otherExercise + "," + otherVersion + ",1)"));
      assertEquals("23505", duplicateOrder.getSQLState());
      try (Connection publisher = connect(url)) {
        publisher.setAutoCommit(false);
        sql(publisher, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + raceSet);
        var started = new CountDownLatch(1); var workers = Executors.newSingleThreadExecutor();
        try {
          var edit = workers.submit(() -> {
            try (Connection editor = connect(url)) {
              started.countDown();
              try { sql(editor, "INSERT INTO aitutor.assessment_set_questions VALUES (" + raceSet + ",2," + otherExercise + "," + otherVersion + ",1)"); return true; }
              catch (SQLException expected) { return false; }
            }
          });
          assertTrue(started.await(10, TimeUnit.SECONDS));
          publisher.commit();
          assertFalse(edit.get(20, TimeUnit.SECONDS), "Concurrent edit must not modify a published set");
        } finally { workers.shutdownNow(); }
      }
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_set_questions WHERE question_set_id=" + raceSet));
    }
  }

  @Test void legacyAndVerifiedVersionedAssessmentsPreserveOwnershipAndHistory() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var jdbc = new JdbcTemplate(ds);
    var repo = new LearningRepository(jdbc, new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('flow-student','STUDENT'),('other-student','STUDENT'),('race-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='flow-student'");
      long other = number(c, "SELECT id FROM aitutor.users WHERE username='other-student'");
      long race = number(c, "SELECT id FROM aitutor.users WHERE username='race-student'");
      String publicAssessment = "assessment-num-01-a";
      sql(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'DRAFT-ONLY',1,'num01-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1");
      var legacy = tx.execute(t -> service.startSession(student, publicAssessment));
      String legacyId = String.valueOf(legacy.get("id"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL"));
      registerNum01Fixture(c);
      assertEquals(legacyId, tx.execute(t -> service.startSession(student, publicAssessment)).get("id"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.startAssessmentAttempt(other, legacyId, "asmt-n01-01")));
      answerSession(service, tx, c, student, legacyId);
      var firstResult = tx.execute(t -> service.complete(student, legacyId));
      assertEquals(5, firstResult.get("correctCount"));
      assertEquals(firstResult, tx.execute(t -> service.complete(student, legacyId)));
      long legacyNumeric = Long.parseLong(legacyId.substring(8));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric + " AND student_id=" + student + " AND policy_id='NUM-01' AND policy_version='num01-v1' AND question_count=5 AND valid_count=5 AND correct_count=5"));
      assertThrows(SQLException.class, () -> sql(c, "UPDATE aitutor.assessment_result_snapshots SET mastery_level='DEVELOPING' WHERE session_id=" + legacyNumeric));
      assertThrows(SQLException.class, () -> sql(c, "DELETE FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_result_snapshots SELECT * FROM aitutor.assessment_result_snapshots WHERE session_id=" + legacyNumeric));
      String masteryTime = text(c, "SELECT last_assessed_at::text FROM aitutor.mastery WHERE student_id=" + student);
      tx.execute(t -> service.complete(student, legacyId));
      assertEquals(masteryTime, text(c, "SELECT last_assessed_at::text FROM aitutor.mastery WHERE student_id=" + student));

      var versioned = tx.execute(t -> service.startSession(student, publicAssessment));
      String versionedId = String.valueOf(versioned.get("id"));
      assertEquals("num01-assessment-set-b", versioned.get("questionSetVersion"));
      assertEquals(versionedId, tx.execute(t -> service.startSession(student, publicAssessment)).get("id"));
      assertFalse(new ObjectMapper().writeValueAsString(versioned).contains("answer_key"));
      assertFalse(new ObjectMapper().writeValueAsString(versioned).contains("grading_rule"));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.startAssessmentAttempt(student, versionedId, "asmt-n01-01")));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL AND policy_version='num01-v1' AND max_score=5"));
      long originalVersion = number(c, "SELECT exercise_version_id FROM aitutor.assessment_session_questions WHERE session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY order_index LIMIT 1");
      long newer = number(c, "INSERT INTO aitutor.exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT exercise_id,2,question_data,answer_key,grading_rule FROM aitutor.exercise_versions WHERE id=" + originalVersion + " RETURNING id");
      sql(c, "SELECT aitutor.publish_exercise_version(" + newer + ")");
      assertEquals(originalVersion, number(c, "SELECT exercise_version_id FROM aitutor.assessment_session_questions WHERE session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY order_index LIMIT 1"));
      String firstExercise = text(c, "SELECT v.question_data->>'id' FROM aitutor.assessment_session_questions q JOIN aitutor.exercise_versions v ON v.id=q.exercise_version_id WHERE q.session_id=" + Long.parseLong(versionedId.substring(8)) + " ORDER BY q.order_index LIMIT 1");
      String mismatchId = String.valueOf(tx.execute(t -> service.startAssessmentAttempt(student, versionedId, firstExercise)).get("id"));
      long mismatchNumericId = Long.parseLong(mismatchId.substring(8));
      sql(c, "UPDATE aitutor.attempts SET exercise_version_id=" + newer + " WHERE id=" + mismatchNumericId);
      var tamperedDraft = new ObjectMapper().readTree("{\"type\":\"MULTIPLE_CHOICE\",\"optionId\":\"count-1\"}");
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.saveDraft(student, mismatchId, tamperedDraft)));
      assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.complete(student, versionedId)));
      sql(c, "UPDATE aitutor.attempts SET exercise_version_id=" + originalVersion + " WHERE id=" + mismatchNumericId);
      answerSession(service, tx, c, student, versionedId);
      var completeWorkers = Executors.newFixedThreadPool(2); var completeGate = new CountDownLatch(1);
      Map<String, Object> secondResult;
      try {
        var completions = java.util.stream.IntStream.range(0, 2).mapToObj(i -> completeWorkers.submit(() -> {
          assertTrue(completeGate.await(10, TimeUnit.SECONDS));
          return tx.execute(t -> service.complete(student, versionedId));
        })).toList();
        completeGate.countDown();
        secondResult = completions.get(0).get(20, TimeUnit.SECONDS);
        assertEquals(secondResult, completions.get(1).get(20, TimeUnit.SECONDS));
      } finally { completeWorkers.shutdownNow(); }
      assertEquals(5, secondResult.get("correctCount"));
      assertEquals(2, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
      assertEquals(secondResult, tx.execute(t -> service.complete(student, versionedId)));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE question_set_id IS NOT NULL AND earned_score=5"));
      var teacher = new TeacherLearningRepository(jdbc);
      long skill = number(c, "SELECT id FROM aitutor.skills WHERE code='NUM-01'");
      assertEquals(2, teacher.sessions(student, skill).size());
      assertEquals(10, teacher.assessmentAttempts(student, skill).size());

      var workers = Executors.newFixedThreadPool(2); var gate = new CountDownLatch(1);
      try {
        var futures = java.util.stream.IntStream.range(0, 2).mapToObj(i -> workers.submit(() -> {
          assertTrue(gate.await(10, TimeUnit.SECONDS));
          return tx.execute(t -> service.startSession(race, publicAssessment)).get("id");
        })).toList();
        gate.countDown();
        assertEquals(futures.get(0).get(20, TimeUnit.SECONDS), futures.get(1).get(20, TimeUnit.SECONDS));
      } finally { workers.shutdownNow(); }
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + race + " AND status='IN_PROGRESS'"));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='RETIRED' WHERE set_code='A'");
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(other, publicAssessment)));
      assertEquals(10, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND context='ASSESSMENT'"));
    }
  }

  @Test void snapshotFailureRollsBackAssessmentAndMastery() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('rollback-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='rollback-student'");
      String id = String.valueOf(tx.execute(t -> service.startSession(student, "assessment-num-01-a")).get("id"));
      long pendingId = Long.parseLong(id.substring(8));
      assertThrows(SQLException.class, () -> sql(c, "INSERT INTO aitutor.assessment_result_snapshots(session_id,student_id,skill_id,policy_id,policy_version,mastery_level,question_count,valid_count,correct_count,independent_correct_count,representation_count,normalized_score,evidence_summary,completed_at) SELECT id,student_id,skill_id,'NUM-01','num01-v1','DEVELOPING',total_count,total_count,0,0,1,0,'{}',now() FROM aitutor.assessment_sessions WHERE id=" + pendingId));
      answerSession(service, tx, c, student, id);
      sql(c, "CREATE FUNCTION aitutor.test_reject_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test'; END $$");
      sql(c, "CREATE TRIGGER test_reject BEFORE INSERT ON aitutor.assessment_result_snapshots FOR EACH ROW EXECUTE FUNCTION aitutor.test_reject_snapshot()");
      assertThrows(RuntimeException.class, () -> tx.execute(t -> service.complete(student, id)));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student + " AND status='COMPLETED'"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.attempts WHERE student_id=" + student + " AND is_correct IS NOT NULL"));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.mastery WHERE student_id=" + student));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
      sql(c, "DROP TRIGGER test_reject ON aitutor.assessment_result_snapshots");
      tx.execute(t -> service.complete(student, id));
      assertEquals(1, number(c, "SELECT count(*) FROM aitutor.assessment_result_snapshots WHERE student_id=" + student));
    }
  }

  @Test void changedLegacyContentCannotBeSilentlyRegistered() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('changed-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='changed-student'");
      sql(c, "UPDATE aitutor.exercise_versions SET answer_key=jsonb_set(answer_key,'{optionId}',to_jsonb('changed'::text)) WHERE id=(SELECT v.id FROM aitutor.exercise_versions v JOIN aitutor.exercises e ON e.id=v.exercise_id WHERE e.code='ASMT-N01-01')");
      registerNum01Fixture(c);
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(student, "assessment-num-01-a")));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student));
    }
  }

  @Test void inconsistentLegacyOrderCannotBeSilentlyRegistered() throws Exception {
    String url = database(); flyway(url, null).migrate();
    var ds = new DriverManagerDataSource(url, USER, "");
    var repo = new LearningRepository(new JdbcTemplate(ds), new ObjectMapper());
    var service = new StudentLearningService(repo, new CurriculumLearningService(repo),
        new GradingDispatcher(new Num01Grader(), new Num01Evidence()), new Num01MasteryPolicy(),
        new MasteryPolicyRegistry(List.of(new Num01VersionedMasteryPolicy(new Num01MasteryPolicy()))));
    var tx = new TransactionTemplate(new DataSourceTransactionManager(ds));
    try (Connection c = connect(url)) {
      sql(c, "INSERT INTO aitutor.users(username,role) VALUES ('reordered-student','STUDENT')");
      long student = number(c, "SELECT id FROM aitutor.users WHERE username='reordered-student'");
      sql(c, "UPDATE aitutor.assessment_exercises SET order_index=CASE order_index WHEN 1 THEN 2 WHEN 2 THEN 1 ELSE order_index END WHERE order_index IN (1,2)");
      registerNum01Fixture(c);
      assertThrows(IllegalStateException.class, () -> tx.execute(t -> service.startSession(student, "assessment-num-01-a")));
      assertEquals(0, number(c, "SELECT count(*) FROM aitutor.assessment_sessions WHERE student_id=" + student));
    }
  }

  private void registerNum01Fixture(Connection c) throws Exception {
    var versionIds = new java.util.ArrayList<Long>();
    try (Statement s = c.createStatement(); ResultSet r = s.executeQuery("SELECT v.id FROM aitutor.assessment_exercises ae JOIN aitutor.exercise_versions v ON v.exercise_id=ae.exercise_id AND v.version_number=1 ORDER BY ae.order_index")) {
      while (r.next()) versionIds.add(r.getLong(1));
    }
    assertEquals(10, versionIds.size());
    for (long id : versionIds) sql(c, "SELECT aitutor.publish_exercise_version(" + id + ")");
    for (String code : List.of("A", "B")) {
      long id = number(c, "INSERT INTO aitutor.assessment_question_sets(assessment_id,skill_id,lesson_id,set_code,version_number,policy_version) SELECT a.id,s.id,l.id,'" + code + "',1,'num01-v1' FROM aitutor.assessments a,aitutor.skills s,aitutor.lessons l WHERE s.code='NUM-01' AND l.code='L-NUM-COUNT' LIMIT 1 RETURNING id");
      int offset = "A".equals(code) ? 0 : 5;
      sql(c, "INSERT INTO aitutor.assessment_set_questions(question_set_id,order_index,exercise_id,exercise_version_id,points) SELECT " + id + ",ae.order_index-" + offset + ",ae.exercise_id,v.id,ae.points FROM aitutor.assessment_exercises ae JOIN aitutor.exercise_versions v ON v.exercise_id=ae.exercise_id AND v.version_number=1 WHERE ae.order_index BETWEEN " + (offset+1) + " AND " + (offset+5));
      sql(c, "UPDATE aitutor.assessment_question_sets SET status='PUBLISHED' WHERE id=" + id);
    }
  }

  private void answerSession(StudentLearningService service, TransactionTemplate tx, Connection c, long student, String sessionId) throws Exception {
    long id = Long.parseLong(sessionId.substring(8)); var json = new ObjectMapper();
    try (Statement statement = c.createStatement(); ResultSet r = statement.executeQuery("SELECT v.question_data::text,v.answer_key::text FROM aitutor.assessment_session_questions sq JOIN aitutor.exercise_versions v ON v.id=sq.exercise_version_id WHERE sq.session_id=" + id + " ORDER BY sq.order_index")) {
      while (r.next()) {
        var q = json.readTree(r.getString(1)); var key = json.readTree(r.getString(2));
        String exercise = q.path("id").asText();
        var attempt = tx.execute(t -> service.startAssessmentAttempt(student, sessionId, exercise));
        String attemptId = String.valueOf(attempt.get("id"));
        ObjectNode answer = json.createObjectNode().put("type", q.path("type").asText());
        switch (q.path("type").asText()) {
          case "MULTIPLE_CHOICE" -> answer.put("optionId", key.path("optionId").asText());
          case "TAP_TO_COUNT" -> { answer.put("optionId", key.path("optionId").asText()); answer.set("objectIds", key.path("objectIds")); }
          case "DRAG_DROP" -> { var ids = answer.putArray("itemIds"); for (int i=0;i<key.path("count").asInt();i++) ids.add(q.path("objects").get(i).path("id").asText()); }
          default -> throw new AssertionError("Unexpected NUM-01 type");
        }
        assertEquals(Map.of("saved", true), tx.execute(t -> service.saveDraft(student, attemptId, answer)));
        assertThrows(IllegalArgumentException.class, () -> tx.execute(t -> service.nextHint(student, attemptId)));
      }
    }
  }
}
